/**
 * Analyses the built-in pieces for sight-reading, so that the app ships their analyses and no device has to work them out.
 *
 * Usage: node scripts/build-built-in-analyses.ts [--check]
 *
 * Writes `public/built-in/analyses.json`. A piece keeps its earlier analysis when neither its score file nor the
 * analyser version has changed, so only new and changed pieces are analysed. With `--check`, nothing is written,
 * and the script fails if any piece's analysis is missing or out of date.
 *
 * The analysis itself is the app's: the score is read by the same extraction code under jsdom, and the steps are
 * analysed by a headless Elm program built from the app's own modules.
 */
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { JSDOM } from "jsdom";
import { build } from "vite";
import {
  formatShippedAnalyses,
  leftoverPieceIds,
  outdatedPieceIds,
  type ShippedAnalysis,
} from "./shipped-analyses.ts";

const root = path.resolve(import.meta.dirname, "..");
const builtInFolder = path.join(root, "public", "built-in");
const outputFile = path.join(builtInFolder, "analyses.json");
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "piopiano-analyses-"));

type Entry = { id: string; file: string };
type Analyse = (request: object) => Promise<ShippedAnalysis>;

async function main(isCheck: boolean) {
  const entries: Entry[] = readJson(path.join(builtInFolder, "manifest.json"));
  const shipped: ShippedAnalysis[] = fs.existsSync(outputFile)
    ? readJson(outputFile)
    : [];
  const expected = entries.map((entry) => ({
    pieceId: entry.id,
    scoreHash: hashOf(entry.file),
  }));
  const analyse = await startWorker();
  const { analyserVersion } = await analyse({
    pieceId: "",
    steps: [],
    measures: [],
  });
  const outdated = outdatedPieceIds(expected, shipped, analyserVersion);
  const leftover = leftoverPieceIds(expected, shipped);
  if (isCheck) return report(outdated, leftover);
  if (outdated.length === 0 && leftover.length === 0)
    return console.log("The built-in pieces' analyses are up to date.");
  const extract = await loadExtraction();
  const analyses: ShippedAnalysis[] = [];
  for (const [index, entry] of entries.entries()) {
    const scoreHash = expected[index]?.scoreHash ?? "";
    const earlier = shipped.find((analysis) => analysis.pieceId === entry.id);
    if (earlier && !outdated.includes(entry.id)) {
      analyses.push(earlier);
      continue;
    }
    const started = performance.now();
    analyses.push({ ...(await analyse(await extract(entry))), scoreHash });
    console.log(`${entry.id}: ${Math.round(performance.now() - started)} ms`);
  }
  fs.writeFileSync(outputFile, formatShippedAnalyses(analyses));
  console.log(
    `Analysed ${outdated.length} of ${entries.length} built-in pieces.`,
  );
}

function report(outdated: string[], leftover: string[]) {
  if (outdated.length === 0 && leftover.length === 0) return;
  console.error(
    `Shipped analyses are out of date for: ${[...outdated, ...leftover].join(", ")}.\n` +
      "Run `npm run analyse:built-ins` and commit public/built-in/analyses.json.",
  );
  process.exitCode = 1;
}

function readJson<T>(file: string): T {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function hashOf(file: string): string {
  return createHash("sha256")
    .update(fs.readFileSync(path.join(builtInFolder, file)))
    .digest("hex");
}

/** Compiles the headless Elm analyser and returns a function that sends it one piece at a time. */
async function startWorker(): Promise<Analyse> {
  const compiled = path.join(scratch, "worker.js");
  await promisify(execFile)(
    path.join(root, "node_modules", ".bin", "elm"),
    ["make", "src/elm/AnalysisWorker.elm", "--optimize", "--output", compiled],
    { cwd: root },
  );
  const scope: { Elm?: ElmScope } = {};
  new Function(fs.readFileSync(compiled, "utf8")).call(scope);
  const worker = scope.Elm?.AnalysisWorker.init();
  if (!worker) throw new Error("The Elm analyser did not start.");
  return (request) =>
    new Promise((resolve, reject) => {
      const answer = (reply: WorkerReply) => {
        worker.ports.analysed.unsubscribe(answer);
        if ("analysis" in reply) resolve(reply.analysis);
        else reject(new Error(reply.error));
      };
      worker.ports.analysed.subscribe(answer);
      worker.ports.analyse.send(request);
    });
}

type WorkerReply = { analysis: ShippedAnalysis } | { error: string };

type ElmScope = {
  AnalysisWorker: {
    init(): {
      ports: {
        analyse: { send(value: object): void };
        analysed: {
          subscribe(callback: (reply: WorkerReply) => void): void;
          unsubscribe(callback: (reply: WorkerReply) => void): void;
        };
      };
    };
  };
};

/**
 * Loads the app's score extraction under jsdom and returns a function that reads a built-in piece's steps and measures.
 * The extraction modules are first bundled by Vite, as for the app itself, so that their imports resolve as they do there.
 */
async function loadExtraction() {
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
  return async (entry: Entry) => {
    const bytes = fs.readFileSync(path.join(builtInFolder, entry.file));
    const xml = entry.file.toLowerCase().endsWith(".mxl")
      ? unpackMxl(new Uint8Array(bytes))
      : bytes.toString("utf8");
    return { pieceId: entry.id, ...(await extractFromXml(xml)) };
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

try {
  await main(process.argv.includes("--check"));
} finally {
  fs.rmSync(scratch, { recursive: true, force: true });
}
