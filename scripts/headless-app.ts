/**
 * Runs Elm programs from the app as headless workers in Node, outside a browser.
 * Scripts use these to work out what the app would, with the app's own code.
 */
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { startThreadPool, type ThreadPool } from "./thread-pool.ts";

const root = path.resolve(import.meta.dirname, "..");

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
): Promise<ThreadPool<Answer>> {
  const compiled = path.join(scratch, `${moduleName}.js`);
  await promisify(execFile)(
    path.join(root, "node_modules", ".bin", "elm"),
    ["make", `src/elm/${moduleName}.elm`, "--optimize", "--output", compiled],
    { cwd: root },
  );
  return startThreadPool(
    threadCode,
    { eval: true, workerData: { compiled, moduleName } },
    threadCount,
  );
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
