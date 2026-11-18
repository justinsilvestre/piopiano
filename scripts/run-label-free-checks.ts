/**
 * Runs the checks of the harmonic analysis that need no expert's analysis over a spread of library pieces no expert has analysed,
 * declared in `unanalysed-pieces.ts`, so that a change to the engine can be judged on music outside the benchmark's test pieces.
 *
 * Usage: node scripts/run-label-free-checks.ts [--threads N] [--only text]
 *
 * Each piece is heard as written, from its first measure to its end or for the measures its declaration gives. What is extracted from the scores
 * is kept in `.cache/built-in-extractions`, as for the built-in analyses. `--only` keeps the pieces whose id holds the text, and `--threads`
 * sets how many pieces are analysed at once, 2 by default. A report of the checks per piece, `summary.md`, and `summary.json` are written to
 * `.cache/harmonic-analysis-spread/`. They hold no timings, so that two runs on the same code give the same files, and `summary.json` holds
 * every figure under `figures`, which `benchmarks/compare-summaries.ts` compares between two runs.
 */
import fs from "node:fs";
import path from "node:path";
import { buildExtractionBundle } from "./extraction-bundle.ts";
import { openExtractionCache } from "./extraction-cache.ts";
import { withScratch } from "./headless-app.ts";
import {
  type SpreadResult,
  spreadFiguresOf,
  spreadSummaryMarkdown,
} from "./label-free-summary.ts";
import type { SpreadRequest } from "./label-free-thread.ts";
import { hashFile } from "./stamped-files.ts";
import { startThreadPool } from "./thread-pool.ts";
import {
  UNANALYSED_PIECES,
  type UnanalysedPiece,
} from "./unanalysed-pieces.ts";

const root = path.join(import.meta.dirname, "..");
const builtInFolder = path.join(root, "public", "built-in");
const cacheFolder = path.join(root, ".cache", "built-in-extractions");
const outputFolder = path.join(root, ".cache", "harmonic-analysis-spread");
const threadScript = new URL("./label-free-thread.ts", import.meta.url);
/** Each thread may hold this much, since the engine keeps a snapshot of everything heard after every event. */
const HEAP_PER_THREAD_MB = 8_000;

type Answer = Readonly<{
  result: SpreadResult;
  report: string;
  seconds: number;
}>;

async function main(args: readonly string[]) {
  const only = flagValue(args, "--only");
  const pieces = UNANALYSED_PIECES.filter(
    (each) => only === undefined || each.id.includes(only),
  );
  const extractions = await extractAll(pieces);
  fs.rmSync(outputFolder, { recursive: true, force: true });
  fs.mkdirSync(outputFolder, { recursive: true });
  const results = await analyseAll(
    pieces,
    extractions,
    Number(flagValue(args, "--threads") ?? 2),
  );
  const title = "Checks without an expert's analysis, over library pieces";
  const summary = spreadSummaryMarkdown(title, results);
  fs.writeFileSync(path.join(outputFolder, "summary.md"), summary);
  fs.writeFileSync(
    path.join(outputFolder, "summary.json"),
    `${JSON.stringify({ figures: spreadFiguresOf(results), pieces: results }, rounded, 1)}\n`,
  );
  console.log(`\n${summary}\nReports in ${outputFolder}.`);
}

async function extractAll(
  pieces: readonly UnanalysedPiece[],
): Promise<string[]> {
  const files = new Map(
    readManifest().map((entry) => [
      entry.id,
      path.join(builtInFolder, entry.file),
    ]),
  );
  return withScratch(async (scratch) => {
    const cache = openExtractionCache(
      cacheFolder,
      await buildExtractionBundle(scratch),
    );
    return Promise.all(
      pieces.map(({ id }) => {
        const file = files.get(id);
        if (file === undefined)
          throw new Error(`${id} is not in the library's manifest.`);
        return cache.extracted(id, file, hashFile(file));
      }),
    ).finally(cache.stop);
  });
}

/** Analyses the pieces on several threads, the longest first, writes each piece's report as it comes, and gives the results in declared order. */
async function analyseAll(
  pieces: readonly UnanalysedPiece[],
  extractions: readonly string[],
  threads: number,
): Promise<SpreadResult[]> {
  const pool = startThreadPool<Answer>(
    threadScript,
    { resourceLimits: { maxOldGenerationSizeMb: HEAP_PER_THREAD_MB } },
    threads,
  );
  const order = pieces
    .map((_, index) => index)
    .sort(
      (one, other) =>
        (extractions[other]?.length ?? 0) - (extractions[one]?.length ?? 0),
    );
  const answers = new Map(
    order.map((index) => [
      index,
      analyseOne(pool.ask, requestOf(pieces[index], extractions[index])),
    ]),
  );
  try {
    return await Promise.all(
      pieces.map((_, index) => answers.get(index) as Promise<SpreadResult>),
    );
  } finally {
    await pool.stop();
  }
}

async function analyseOne(
  ask: (request: object) => Promise<Answer>,
  request: SpreadRequest,
): Promise<SpreadResult> {
  const { result, report, seconds } = await ask(request);
  fs.writeFileSync(path.join(outputFolder, `${request.id}.md`), report);
  console.log(
    `${request.id}: ${result.figures.events} events, ${seconds.toFixed(1)} s`,
  );
  return result;
}

function requestOf(
  piece: UnanalysedPiece | undefined,
  extraction: string | undefined,
): SpreadRequest {
  return {
    id: piece?.id ?? "",
    kind: piece?.kind ?? "",
    extraction: extraction ?? "",
    measures: piece?.measures,
  };
}

function readManifest(): readonly Readonly<{ id: string; file: string }>[] {
  return JSON.parse(
    fs.readFileSync(path.join(builtInFolder, "manifest.json"), "utf8"),
  );
}

function flagValue(args: readonly string[], flag: string): string | undefined {
  const at = args.indexOf(flag);
  return at < 0 ? undefined : args[at + 1];
}

/** Rounds lengths in whole notes, so that the JSON does not change with the order in which they were added. */
function rounded(_key: string, value: unknown): unknown {
  return typeof value === "number" ? Number(value.toFixed(6)) : value;
}

await main(process.argv.slice(2));
