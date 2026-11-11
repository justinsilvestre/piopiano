/**
 * Analyses the built-in pieces for sight-reading, so that the app ships their analyses and no device has to work them out.
 *
 * Usage: node scripts/build-built-in-analyses.ts [--check] [--only=<piece id>,<piece id>...] [--sample=<count>]
 *
 * Writes three files: `public/built-in/exercise-index.json`, the excerpts that exercises are chosen from, which the
 * app reads when sight-reading first needs it; `public/built-in/piece-grades.json`, each piece's grade, which the app
 * reads at startup; and `scripts/built-in-score-hashes.json`, the hash of the score file each piece was analysed from.
 * A piece keeps its earlier analysis when neither its score file nor the version of its index has changed, so only new
 * and changed pieces are analysed. With `--check`, nothing is written, and the script fails if any piece's analysis
 * is missing or out of date.
 *
 * With `--only`, the named pieces are analysed afresh, and with `--sample`, a fixed sample of about that many pieces
 * from every grade, mostly short ones. Every other piece keeps its earlier analysis, even when it is out of date.
 * This is for trying an analysis change quickly; the files it writes must not be committed.
 *
 * Two caches in `.cache/`, which git ignores, keep the slow steps' results. `built-in-extractions/` keeps the steps
 * and measures read from each score, until the score or the bundled extraction code changes. `built-in-analyses/`
 * keeps each piece's candidate excerpts, until what was extracted or the analyser's version changes. A piece's index
 * and grade are always worked out again from its candidates, which takes seconds for the whole library.
 *
 * The analysis itself is the app's: the score is read by the same extraction code under jsdom, and the steps are
 * analysed by a headless Elm program built from the app's own modules.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { openCandidateCache } from "./candidate-cache.ts";
import { buildExtractionBundle } from "./extraction-bundle.ts";
import { openExtractionCache } from "./extraction-cache.ts";
import { startElmWorkers, withScratch } from "./headless-app.ts";
import { inTurns, startProgress } from "./in-turns.ts";
import { samplePieceIds } from "./piece-sample.ts";
import {
  formatShippedFiles,
  leftoverPieceIds,
  outdatedPieceIds,
  type PieceIndex,
  type ShippedAnalysis,
  type ShippedFiles,
  shippedAnalyses,
} from "./shipped-analyses.ts";
import { hashFile } from "./stamped-files.ts";
import type { Ask } from "./thread-pool.ts";

const root = path.resolve(import.meta.dirname, "..");
const builtInFolder = path.join(root, "public", "built-in");
const cacheFolders = {
  extractions: path.join(root, ".cache", "built-in-extractions"),
  candidates: path.join(root, ".cache", "built-in-analyses"),
};
const outputFiles = {
  index: path.join(builtInFolder, "exercise-index.json"),
  grades: path.join(builtInFolder, "piece-grades.json"),
  hashes: path.join(root, "scripts", "built-in-score-hashes.json"),
};

type Entry = { id: string; file: string };
type Options = { isCheck: boolean; only?: string[]; sampleSize?: number };

/** The analyser's version, which covers the candidates, and the version of a piece's index, which covers everything. */
type Versions = { analyser: number; index: number };

async function main(options: Options, scratch: string) {
  const workers = await startElmWorkers<unknown>("AnalysisWorker", scratch);
  try {
    await checkOrUpdate(options, scratch, workers.ask);
  } finally {
    await workers.stop();
  }
}

async function checkOrUpdate(
  options: Options,
  scratch: string,
  ask: Ask<unknown>,
) {
  const entries: Entry[] = readJson(path.join(builtInFolder, "manifest.json"));
  const shipped = readShipped();
  const scoreHashes = entries.map((entry) => hashFile(scoreFile(entry)));
  const expected = entries.map((entry, position) => ({
    pieceId: entry.id,
    scoreHash: scoreHashes[position] ?? "",
  }));
  const versions = (await ask({ tag: "versions" })) as Versions;
  const outdated = outdatedPieceIds(expected, shipped, versions.index);
  const leftover = leftoverPieceIds(expected, shipped);
  if (options.isCheck) return report(outdated, leftover);
  const earlierById = new Map(shipped.map((s) => [s.pieceId, s]));
  const chosen = chosenPieceIds(options, entries, shipped);
  const unshipped = entries
    .map((entry) => entry.id)
    .filter((pieceId) => !earlierById.has(pieceId));
  const toAnalyse = new Set([...(chosen ?? outdated), ...unshipped]);
  if (toAnalyse.size === 0 && leftover.length === 0)
    return console.log("The built-in pieces' analyses are up to date.");
  const bundle = await buildExtractionBundle(scratch);
  const extractions = openExtractionCache(cacheFolders.extractions, bundle);
  const candidates = openCandidateCache(
    cacheFolders.candidates,
    versions.analyser,
    ask,
  );
  const fresh = new Set(chosen);
  const tick = startProgress(toAnalyse.size, "pieces");
  const analyse = async (
    entry: Entry,
    scoreHash: string,
  ): Promise<ShippedAnalysis> => {
    const earlier = earlierById.get(entry.id);
    if (earlier && !toAnalyse.has(entry.id)) return earlier;
    const extracted = await extractions.extracted(
      entry.id,
      scoreFile(entry),
      scoreHash,
    );
    const analysis = await candidates(entry.id, extracted, fresh.has(entry.id));
    const index = (await ask(
      `{"tag":"index","analysis":${analysis}}`,
    )) as PieceIndex;
    tick();
    return { ...index, scoreHash };
  };
  const analyses = await inTurns(
    entries,
    2 * os.availableParallelism(),
    (entry, position) => analyse(entry, scoreHashes[position] ?? ""),
  ).finally(extractions.stop);
  const formatted = formatShippedFiles(analyses, versions.index);
  for (const key of ["index", "grades", "hashes"] as const)
    fs.writeFileSync(outputFiles[key], formatted[key]);
}

/** The pieces named with `--only` or sampled with `--sample`, or nothing when neither is given. */
function chosenPieceIds(
  options: Options,
  entries: Entry[],
  shipped: ShippedAnalysis[],
): string[] | undefined {
  if (!options.only && options.sampleSize === undefined) return undefined;
  const grades = new Map(shipped.map((s) => [s.pieceId, gradeOf(s.grade)]));
  const sampled = samplePieceIds(
    entries.map((entry) => ({
      pieceId: entry.id,
      grade: grades.get(entry.id),
      size: fs.statSync(scoreFile(entry)).size,
    })),
    options.sampleSize ?? 0,
  );
  return [...(options.only ?? []), ...sampled];
}

/** A shipped grade is either a number or a list that starts with it. */
function gradeOf(grade: unknown): number | undefined {
  const first = Array.isArray(grade) ? grade[0] : grade;
  return typeof first === "number" ? first : undefined;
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

function scoreFile(entry: Entry): string {
  return path.join(builtInFolder, entry.file);
}

function readJson<T>(file: string): T {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function readOptions(argv: string[]): Options {
  const value = (name: string) =>
    argv.find((argument) => argument.startsWith(`--${name}=`))?.split("=")[1];
  const sample = value("sample");
  return {
    isCheck: argv.includes("--check"),
    only: value("only")?.split(","),
    sampleSize: sample === undefined ? undefined : Number(sample),
  };
}

await withScratch((scratch) => main(readOptions(process.argv), scratch));
