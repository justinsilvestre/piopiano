/**
 * Runs parts of the app in Node, outside a browser: the score extraction under jsdom, and Elm programs as headless workers.
 * Scripts use these to work out what the app would, with the app's own code.
 */
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { Worker } from "node:worker_threads";
import { JSDOM } from "jsdom";
import { build } from "vite";

const root = path.resolve(import.meta.dirname, "..");

/** A score's steps and written measures, as the app extracts them. */
export type Extracted = Awaited<
  ReturnType<typeof import("../src/web/score-extraction.ts").extractFromXml>
>;

/**
 * Sends one request to a headless Elm worker and resolves with its answer.
 * A request may also be given as JSON text, which is then parsed on the worker's own thread.
 */
export type Ask<Answer> = (request: object | string) => Promise<Answer>;

type WorkerReply<Answer> = { answer: Answer } | { error: string };

/**
 * Makes a scratch folder for compiled code, and removes it once `work` is done.
 */
export async function withScratch<T>(
  work: (scratch: string) => Promise<T>,
): Promise<T> {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "piopiano-headless-"));
  try {
    return await work(scratch);
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}

/** Headless Elm workers on their own threads, and the means to stop them. */
export type ElmWorkers<Answer> = {
  ask: Ask<Answer>;
  stop: () => Promise<void>;
};

/**
 * Compiles an Elm worker module from `src/elm` and starts it on `threadCount` threads, so that requests are worked on in parallel.
 * By default it uses half the processor's cores, up to eight; more threads made analysis slower, not faster.
 * The module must take requests through a port named `analyse` and answer each through a port named `analysed`,
 * with `{ answer }` or `{ error }`.
 */
export async function startElmWorkers<Answer>(
  moduleName: string,
  scratch: string,
  threadCount = Math.max(
    1,
    Math.min(8, Math.floor(os.availableParallelism() / 2)),
  ),
): Promise<ElmWorkers<Answer>> {
  const compiled = path.join(scratch, `${moduleName}.js`);
  await promisify(execFile)(
    path.join(root, "node_modules", ".bin", "elm"),
    ["make", `src/elm/${moduleName}.elm`, "--optimize", "--output", compiled],
    { cwd: root },
  );
  const threads = Array.from({ length: threadCount }, () =>
    startThread<Answer>(compiled, moduleName),
  );
  const ask: Ask<Answer> = (request) => {
    const thread = threads.reduce((least, other) =>
      other.waiting.length < least.waiting.length ? other : least,
    );
    return new Promise((resolve, reject) => {
      thread.waiting.push({ resolve, reject });
      thread.worker.postMessage(request);
    });
  };
  const stop = async () => {
    await Promise.all(threads.map((thread) => thread.worker.terminate()));
  };
  return { ask, stop };
}

/** The code each thread runs: it starts the compiled Elm worker and relays requests and replies. */
const threadCode = `
const fs = require("node:fs");
const { parentPort, workerData } = require("node:worker_threads");
const scope = {};
new Function(fs.readFileSync(workerData.compiled, "utf8")).call(scope);
const app = scope.Elm[workerData.moduleName].init();
app.ports.analysed.subscribe((reply) => parentPort.postMessage(reply));
parentPort.on("message", (request) =>
  app.ports.analyse.send(typeof request === "string" ? JSON.parse(request) : request),
);
`;

type Waiting<Answer> = {
  resolve: (answer: Answer) => void;
  reject: (error: Error) => void;
};

/** Starts one thread. A thread answers its requests in the order it receives them. */
function startThread<Answer>(compiled: string, moduleName: string) {
  const worker = new Worker(threadCode, {
    eval: true,
    workerData: { compiled, moduleName },
  });
  const waiting: Waiting<Answer>[] = [];
  worker.on("message", (reply: WorkerReply<Answer>) => {
    const next = waiting.shift();
    if ("answer" in reply) next?.resolve(reply.answer);
    else next?.reject(new Error(reply.error));
  });
  worker.on("error", (error: Error) => {
    for (const next of waiting.splice(0)) next.reject(error);
  });
  return { worker, waiting };
}

/**
 * A hash of everything the score extraction depends on: the TypeScript sources of the app and the locked dependency versions.
 * When it is unchanged, extracting a score again gives the same steps and measures.
 */
export function extractionCodeHash(): string {
  const hash = createHash("sha256");
  const sources = fs
    .readdirSync(path.join(root, "src", "web"), { recursive: true })
    .map(String)
    .filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts"))
    .sort();
  for (const file of sources) {
    hash.update(file);
    hash.update(fs.readFileSync(path.join(root, "src", "web", file)));
  }
  return hash
    .update(fs.readFileSync(path.join(root, "package-lock.json")))
    .digest("hex");
}

/**
 * Loads the app's score extraction under jsdom, and returns a function that reads a score file's steps and measures.
 * The extraction modules are first bundled by Vite, as for the app itself, so that their imports resolve as they do there.
 */
export async function loadExtraction(
  scratch: string,
): Promise<(file: string) => Promise<Extracted>> {
  await build({
    configFile: false,
    root,
    logLevel: "warn",
    build: {
      outDir: scratch,
      emptyOutDir: false,
      lib: {
        entry: {
          extraction: "src/web/score-extraction.ts",
          files: "src/web/bridges/files.ts",
        },
        formats: ["es"],
      },
    },
  });
  installDom();
  const { extractFromXml }: typeof import("../src/web/score-extraction.ts") =
    await import(path.join(scratch, "extraction.js"));
  const { unpackMxl }: typeof import("../src/web/bridges/files.ts") =
    await import(path.join(scratch, "files.js"));
  return async (file) => {
    const bytes = fs.readFileSync(file);
    const xml = file.toLowerCase().endsWith(".mxl")
      ? unpackMxl(new Uint8Array(bytes))
      : bytes.toString("utf8");
    return extractFromXml(xml);
  };
}

/**
 * Gives Node the browser globals that the score extraction uses, taken from a jsdom window.
 * jsdom has no canvas, so text is measured by a stand-in. Text widths affect only the layout, never the steps or measures.
 */
function installDom() {
  const { window } = new JSDOM("<!doctype html><html><body></body></html>");
  const textMeasurer = {
    font: "",
    measureText: (text: string) => ({ width: text.length }),
  };
  window.HTMLCanvasElement.prototype.getContext = (() => textMeasurer) as never;
  for (const name of Object.getOwnPropertyNames(window)) {
    if (name in globalThis) continue;
    Object.defineProperty(globalThis, name, {
      configurable: true,
      get: () => window[name as keyof typeof window],
    });
  }
}
