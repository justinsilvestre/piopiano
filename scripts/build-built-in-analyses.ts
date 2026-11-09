/**
 * Analyses the built-in pieces for sight-reading, so that the app ships their analyses and no device has to work them out.
 *
 * Usage: node scripts/build-built-in-analyses.ts [--check]
 *
 * Writes three files: `public/built-in/exercise-index.json`, the excerpts that exercises are chosen from, which the
 * app reads when sight-reading first needs it; `public/built-in/piece-levels.json`, each piece's level, which the app
 * reads at startup; and `scripts/built-in-score-hashes.json`, the hash of the score file each piece was analysed from.
 * A piece keeps its earlier analysis when neither its score file nor the analyser version has changed, so only new
 * and changed pieces are analysed. With `--check`, nothing is written, and the script fails if any piece's analysis
 * is missing or out of date.
 *
 * The analysis itself is the app's: the score is read by the same extraction code under jsdom, and the steps are
 * analysed by a headless Elm program built from the app's own modules.
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  type Ask,
  type ElmWorkers,
  loadExtraction,
  startElmWorkers,
  withScratch,
} from "./headless-app.ts";
import {
  formatShippedFiles,
  leftoverPieceIds,
  outdatedPieceIds,
  type PieceIndex,
  type ShippedAnalysis,
  type ShippedFiles,
  shippedAnalyses,
} from "./shipped-analyses.ts";

const root = path.resolve(import.meta.dirname, "..");
const builtInFolder = path.join(root, "public", "built-in");
const outputFiles = {
  index: path.join(builtInFolder, "exercise-index.json"),
  levels: path.join(builtInFolder, "piece-levels.json"),
  hashes: path.join(root, "scripts", "built-in-score-hashes.json"),
};

type Entry = { id: string; file: string };

async function main(isCheck: boolean, scratch: string) {
  const workers: ElmWorkers<PieceIndex> = await startElmWorkers(
    "AnalysisWorker",
    scratch,
    1,
  );
  try {
    await checkOrUpdate(isCheck, scratch, workers.ask);
  } finally {
    await workers.stop();
  }
}

async function checkOrUpdate(
  isCheck: boolean,
  scratch: string,
  analyse: Ask<PieceIndex>,
) {
  const entries: Entry[] = readJson(path.join(builtInFolder, "manifest.json"));
  const shipped = readShipped();
  const expected = entries.map((entry) => ({
    pieceId: entry.id,
    scoreHash: hashOf(entry.file),
  }));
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
  const extract = await loadExtraction(scratch);
  const analyses: ShippedAnalysis[] = [];
  for (const [index, entry] of entries.entries()) {
    const scoreHash = expected[index]?.scoreHash ?? "";
    const earlier = shipped.find((analysis) => analysis.pieceId === entry.id);
    if (earlier && !outdated.includes(entry.id)) {
      analyses.push(earlier);
      continue;
    }
    const started = performance.now();
    const extracted = await extract(path.join(builtInFolder, entry.file));
    analyses.push({
      ...(await analyse({ pieceId: entry.id, ...extracted })),
      scoreHash,
    });
    console.log(`${entry.id}: ${Math.round(performance.now() - started)} ms`);
  }
  const formatted = formatShippedFiles(analyses, analyserVersion);
  for (const key of ["index", "levels", "hashes"] as const)
    fs.writeFileSync(outputFiles[key], formatted[key]);
  console.log(
    `Analysed ${outdated.length} of ${entries.length} built-in pieces.`,
  );
}

/** Reads the shipped analyses, or none when any of the shipped files is missing. */
function readShipped(): ShippedAnalysis[] {
  if (!Object.values(outputFiles).every((file) => fs.existsSync(file)))
    return [];
  const files: ShippedFiles = {
    index: readJson(outputFiles.index),
    levels: readJson(outputFiles.levels),
    hashes: readJson(outputFiles.hashes),
  };
  return shippedAnalyses(files);
}

function report(outdated: string[], leftover: string[]) {
  if (outdated.length === 0 && leftover.length === 0) return;
  console.error(
    `Shipped analyses are out of date for: ${[...outdated, ...leftover].join(", ")}.\n` +
      "Run `npm run analyse:built-ins` and commit the files it writes.",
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

await withScratch((scratch) => main(process.argv.includes("--check"), scratch));
