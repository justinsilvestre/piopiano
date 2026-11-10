/**
 * Analyses the built-in pieces for sight-reading, so that the app ships their analyses and no device has to work them out.
 *
 * Usage: node scripts/build-built-in-analyses.ts [--check] [--only=<piece id>,<piece id>...]
 *
 * Writes three files: `public/built-in/exercise-index.json`, the excerpts that exercises are chosen from, which the
 * app reads when sight-reading first needs it; `public/built-in/piece-grades.json`, each piece's grade, which the app
 * reads at startup; and `scripts/built-in-score-hashes.json`, the hash of the score file each piece was analysed from.
 * A piece keeps its earlier analysis when neither its score file nor the version of its index has changed, so only new
 * and changed pieces are analysed. With `--check`, nothing is written, and the script fails if any piece's analysis
 * is missing or out of date. With `--only`, only the named pieces are analysed again and every other piece keeps its
 * earlier analysis, even when it is out of date. This is for trying an analysis change on a few pieces quickly; the files
 * it writes must not be committed.
 *
 * Each piece's candidate excerpts are kept in `.cache/built-in-analyses/`, which git ignores. A piece is read and
 * segmented again only when its score, the code that reads scores, or the analyser's version has changed; otherwise its
 * index and grade are worked out again from the kept candidates, which takes seconds for the whole library.
 *
 * The analysis itself is the app's: the score is read by the same extraction code under jsdom, and the steps are
 * analysed by a headless Elm program built from the app's own modules.
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { openCandidateCache } from "./candidate-cache.ts";
import { type Ask, startElmWorkers, withScratch } from "./headless-app.ts";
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
const onlyPieceIds = process.argv
  .find((argument) => argument.startsWith("--only="))
  ?.slice("--only=".length)
  .split(",");
const builtInFolder = path.join(root, "public", "built-in");
const cacheFolder = path.join(root, ".cache", "built-in-analyses");
const outputFiles = {
  index: path.join(builtInFolder, "exercise-index.json"),
  grades: path.join(builtInFolder, "piece-grades.json"),
  hashes: path.join(root, "scripts", "built-in-score-hashes.json"),
};

type Entry = { id: string; file: string };

/** The analyser's version, which covers the candidates, and the version of a piece's index, which covers everything. */
type Versions = { analyser: number; index: number };

async function main(isCheck: boolean, scratch: string) {
  const workers = await startElmWorkers<unknown>("AnalysisWorker", scratch);
  try {
    await checkOrUpdate(isCheck, scratch, workers.ask);
  } finally {
    await workers.stop();
  }
}

async function checkOrUpdate(
  isCheck: boolean,
  scratch: string,
  ask: Ask<unknown>,
) {
  const entries: Entry[] = readJson(path.join(builtInFolder, "manifest.json"));
  const shipped = readShipped();
  const expected = entries.map((entry) => ({
    pieceId: entry.id,
    scoreHash: hashOf(entry.file),
  }));
  const versions = (await ask({ tag: "versions" })) as Versions;
  const outdated = new Set(
    outdatedPieceIds(expected, shipped, versions.index).filter(
      (pieceId) => !onlyPieceIds || onlyPieceIds.includes(pieceId),
    ),
  );
  const leftover = leftoverPieceIds(expected, shipped);
  if (isCheck) return report([...outdated], leftover);
  if (outdated.size === 0 && leftover.length === 0)
    return console.log("The built-in pieces' analyses are up to date.");
  const candidates = openCandidateCache(
    cacheFolder,
    scratch,
    versions.analyser,
    ask,
  );
  const analyse = async (
    entry: Entry,
    scoreHash: string,
  ): Promise<ShippedAnalysis> => {
    const earlier = shipped.find((analysis) => analysis.pieceId === entry.id);
    if (earlier && !outdated.has(entry.id)) return earlier;
    const analysis = await candidates(
      entry.id,
      path.join(builtInFolder, entry.file),
      scoreHash,
    );
    const index = (await ask(
      `{"tag":"index","analysis":${analysis}}`,
    )) as PieceIndex;
    return { ...index, scoreHash };
  };
  const started = performance.now();
  const analyses = await inTurns(entries, (entry, position) =>
    analyse(entry, expected[position]?.scoreHash ?? ""),
  );
  const formatted = formatShippedFiles(analyses, versions.index);
  for (const key of ["index", "grades", "hashes"] as const)
    fs.writeFileSync(outputFiles[key], formatted[key]);
  console.log(
    `Analysed ${outdated.size} of ${entries.length} built-in pieces in ${Math.round((performance.now() - started) / 1000)} s.`,
  );
}

/**
 * Works on the items a few at a time, enough to keep the Elm workers busy without holding every piece in memory,
 * and gives the results in the items' order.
 */
async function inTurns<T, R>(
  items: T[],
  work: (item: T, position: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const position = next++;
      results[position] = await work(items[position] as T, position);
    }
  };
  await Promise.all(Array.from({ length: os.availableParallelism() }, worker));
  return results;
}

/** Reads the shipped analyses, or none when any of the shipped files is missing or has another shape. */
function readShipped(): ShippedAnalysis[] {
  try {
    const files: ShippedFiles = {
      index: readJson(outputFiles.index),
      grades: readJson(outputFiles.grades),
      hashes: readJson(outputFiles.hashes),
    };
    return shippedAnalyses(files);
  } catch {
    return [];
  }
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
