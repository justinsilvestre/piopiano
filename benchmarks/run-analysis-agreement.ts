/**
 * Measures how far the harmonic analysis agrees with experts' Roman-numeral analyses over whole pieces of a reference set,
 * beside how far the experts agree with each other on the same music.
 *
 * Usage: node benchmarks/run-analysis-agreement.ts <corpus folder> [--set core|full|held-out] [--measures N] [--tavern folder] [--beethoven folder] [--scores folder] [--dcml folder] [--threads N] [--only text] [--save | --rescore [--engine commit]] [--saved folder]
 *
 * The pieces are declared in `reference-set.ts`; `core`, the default, is a quick subset. The corpus folder is the When in Rome `Corpus` folder,
 * read in place. Variation themes take their scores from the TAVERN scores converted to MusicXML, in `.cache/tavern-scores` unless given,
 * and Beethoven sonata movements from DCML's scores converted to MusicXML by `convert-beethoven-scores.ts`, in `.cache/beethoven-scores` unless given.
 * The other scores are read from `benchmarks/reference-scores` unless `--scores` gives another folder, such as the main checkout's from a worktree;
 * what is extracted from them is always kept in this checkout's own `benchmarks/reference-scores/.extracted`.
 * DCML's cadence labels, which the When in Rome copies of its analyses leave out, are read from the harmonies tables of DCML's corpora,
 * in `dcml` two folders above the corpus folder unless `--dcml` gives another; where a table is missing, DCML's cadences are derived from its numerals.
 * Each piece runs from its first measure to its end, or its theme's end, as written; `--measures N` stops after N measures, and `--only` keeps
 * the pieces whose name holds the text. Pieces are measured on several threads at once. A report per piece, `summary.md`, and `summary.json`
 * are written to `.cache/harmonic-analysis-agreement/`; they hold no timings, so that two runs on the same code give the same files.
 * `summary.json` holds every figure of the summary under `figures`, which `compare-summaries.ts` compares between two runs.
 * For the `held-out` set, only the totals by kind are written: no report per piece, and no figures by piece.
 *
 * `--save` keeps the engine's output for each piece as soon as it is analysed, labelled with the engine (the commit, and any uncommitted changes to `src/`),
 * in `.cache/harmonic-analysis-engine-output` unless `--saved` gives another folder. `--rescore` scores that saved output again instead of running the engine,
 * and writes the same reports as a run of the engine. It refuses when a piece's output is missing, was saved for another `--measures`,
 * or was saved from another engine than the checkout's, or than the commit `--engine` names.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildExtractionBundle } from "../scripts/extraction-bundle.ts";
import { openExtractionCache } from "../scripts/extraction-cache.ts";
import { withScratch } from "../scripts/headless-app.ts";
import { hashFile } from "../scripts/stamped-files.ts";
import { startThreadPool } from "../scripts/thread-pool.ts";
import {
  type LeftOut,
  type PieceResult,
  READING_THE_FIGURES,
  summaryMarkdown,
  totalsMarkdown,
} from "./agreement-summary.ts";
import type {
  EngineOutput,
  PieceRequest,
} from "./analysis-agreement-thread.ts";
import {
  correctedAnalysis,
  correctedHarmoniesTable,
} from "./analysis-errata.ts";
import { dcmlHarmoniesFileOf } from "./cadence-labels.ts";
import {
  checkedOutEngine,
  committedEngine,
  engineName,
} from "./engine-version.ts";
import { problemOf } from "./reference-problems.ts";
import {
  pathsOf,
  piecesOf,
  type ReferencePiece,
  type SetName,
} from "./reference-set.ts";
import { fileNameOf, problemsOfSaved } from "./saved-engine-output.ts";
import { figuresOfSummary } from "./summary-figures.ts";
import { themesNotUsable } from "./tavern-manifest.ts";

const root = path.join(import.meta.dirname, "..");
const scoresFolder = path.join(import.meta.dirname, "reference-scores");
const cacheFolder = path.join(scoresFolder, ".extracted");
const outputFolder = path.join(root, ".cache", "harmonic-analysis-agreement");
const savedFolder = path.join(
  root,
  ".cache",
  "harmonic-analysis-engine-output",
);
/** The options that take no value. */
const SWITCHES = ["--save", "--rescore"];
const threadScript = new URL("./analysis-agreement-thread.ts", import.meta.url);
/** Each thread may hold this much, since the engine keeps a snapshot of everything heard after every event. */
const HEAP_PER_THREAD_MB = 12_000;

type Options = ReturnType<typeof optionsOf>;
type Planned = Readonly<{
  piece: ReferencePiece;
  paths: ReturnType<typeof pathsOf>;
}>;
type Answer = Readonly<{
  result: PieceResult;
  report: string;
  seconds: number;
}>;

async function main(options: Options) {
  const { runnable, leftOut } = plan(options);
  const engineOutput = engineOutputOf(
    options,
    runnable.map(({ piece }) => piece.name),
  );
  const extractions = await extractAll(runnable);
  fs.rmSync(outputFolder, { recursive: true, force: true });
  fs.mkdirSync(outputFolder, { recursive: true });
  const measured = await measureAll(runnable, extractions, {
    ...options,
    engineOutput,
  });
  const results = measured.flatMap((each) =>
    "result" in each ? [each.result] : [],
  );
  const failed = measured.flatMap((each) => ("reason" in each ? [each] : []));
  const title = `Agreement with experts, ${options.set} set${options.measures === undefined ? "" : `, first ${options.measures} measures`}`;
  const isHeldOut = options.set === "held-out";
  const summary = (isHeldOut ? totalsMarkdown : summaryMarkdown)(
    title,
    results,
    [...leftOut, ...failed],
  );
  fs.writeFileSync(path.join(outputFolder, "summary.md"), summary);
  fs.writeFileSync(
    path.join(outputFolder, "summary.json"),
    `${JSON.stringify({ set: options.set, measures: options.measures, figures: figuresOfSummary(summary), pieces: isHeldOut ? undefined : results, leftOut: [...leftOut, ...failed] }, rounded, 1)}\n`,
  );
  console.log(
    `\n${byKindOf(summary)}\n\n${READING_THE_FIGURES}\n\nReports in ${outputFolder}.`,
  );
}

function optionsOf(args: readonly string[]) {
  const flagValue = (flag: string) => {
    const at = args.indexOf(flag);
    return at < 0 ? undefined : args[at + 1];
  };
  const flagged = new Set(
    args.flatMap((arg, index) =>
      !arg.startsWith("--")
        ? []
        : SWITCHES.includes(arg)
          ? [index]
          : [index, index + 1],
    ),
  );
  const measures = flagValue("--measures");
  const threads = flagValue("--threads");
  return {
    corpus: args.find((_, index) => !flagged.has(index)),
    set: (flagValue("--set") ?? "core") as SetName,
    measures: measures === undefined ? undefined : Number(measures),
    tavern: flagValue("--tavern") ?? path.join(root, ".cache", "tavern-scores"),
    beethoven:
      flagValue("--beethoven") ?? path.join(root, ".cache", "beethoven-scores"),
    scores: flagValue("--scores") ?? scoresFolder,
    dcml: flagValue("--dcml"),
    threads:
      threads === undefined
        ? Math.max(1, Math.min(4, Math.floor(os.availableParallelism() / 4)))
        : Number(threads),
    only: flagValue("--only"),
    save: args.includes("--save"),
    rescore: args.includes("--rescore"),
    saved: flagValue("--saved") ?? savedFolder,
    engine: flagValue("--engine"),
  };
}

/** Where the pieces' snapshots come from. Throws, naming each piece, where the saved output cannot be scored as asked. */
function engineOutputOf(
  options: Options,
  pieces: readonly string[],
): EngineOutput {
  if (options.save && options.rescore)
    throw new Error("Give either --save or --rescore, not both.");
  if (options.engine !== undefined && !options.rescore)
    throw new Error("--engine names the engine to rescore; give --rescore.");
  const engine =
    options.engine === undefined
      ? checkedOutEngine(root)
      : committedEngine(root, options.engine);
  if (!options.rescore)
    return {
      kind: "Analyse",
      savedTo: options.save ? { folder: options.saved, engine } : undefined,
    };
  const problems = problemsOfSaved(options.saved, pieces, {
    engine,
    measures: options.measures,
  });
  if (problems.length > 0)
    throw new Error(
      `Cannot rescore from ${options.saved}:\n${problems.join("\n")}`,
    );
  console.log(`Rescoring the output of engine ${engineName(engine)}.`);
  return { kind: "Load", folder: options.saved };
}

/** The pieces that can be measured, and the rest with why not, each announced in one line. */
function plan(options: Options) {
  if (options.corpus === undefined)
    throw new Error("Give the When in Rome Corpus folder as the argument.");
  const roots = {
    Corpus: options.corpus,
    Tavern: options.tavern,
    Beethoven: options.beethoven,
    Local: options.scores,
  };
  const manifest = path.join(options.tavern, "manifest.tsv");
  const notUsable = fs.existsSync(manifest)
    ? themesNotUsable(fs.readFileSync(manifest, "utf8"))
    : new Set<string>();
  const runnable: Planned[] = [];
  const leftOut: LeftOut[] = [];
  for (const piece of piecesOf(options.set)) {
    if (options.only !== undefined && !piece.name.includes(options.only))
      continue;
    const paths = pathsOf(piece, roots);
    const reason = problemOf(piece, {
      paths,
      analysisFolder: path.join(roots[piece.analyses.root], piece.folder),
      themesNotUsable: notUsable,
    });
    if (reason === undefined) runnable.push({ piece, paths });
    else {
      console.log(`${piece.name}: left out, ${reason}`);
      leftOut.push({ name: piece.name, reason });
    }
  }
  return { runnable, leftOut };
}

async function extractAll(planned: readonly Planned[]): Promise<string[]> {
  return withScratch(async (scratch) => {
    const cache = openExtractionCache(
      cacheFolder,
      await buildExtractionBundle(scratch),
    );
    return Promise.all(
      planned.map(({ piece, paths }) =>
        cache.extracted(cacheNameOf(piece), paths.score, hashFile(paths.score)),
      ),
    ).finally(cache.stop);
  });
}

/** Measures the pieces on several threads, the longest first, and writes each piece's report as it comes. */
async function measureAll(
  planned: readonly Planned[],
  extractions: readonly string[],
  options: Options & Readonly<{ engineOutput: EngineOutput }>,
): Promise<readonly ({ result: PieceResult } | LeftOut)[]> {
  const pool = startThreadPool<Answer>(
    threadScript,
    { resourceLimits: { maxOldGenerationSizeMb: HEAP_PER_THREAD_MB } },
    options.threads,
  );
  const order = planned
    .map((_, index) => index)
    .sort(
      (one, other) =>
        (extractions[other]?.length ?? 0) - (extractions[one]?.length ?? 0),
    );
  const answers = new Map<number, Promise<{ result: PieceResult } | LeftOut>>();
  for (const index of order) {
    const { piece, paths } = planned[index] as Planned;
    answers.set(
      index,
      measureOne(
        pool.ask,
        requestOf(piece, paths, extractions[index] ?? "", options),
        options.set !== "held-out",
      ),
    );
  }
  try {
    return await Promise.all(
      planned.map(
        (_, index) =>
          answers.get(index) as Promise<{ result: PieceResult } | LeftOut>,
      ),
    );
  } finally {
    await pool.stop();
  }
}

async function measureOne(
  ask: (request: object) => Promise<Answer>,
  request: PieceRequest,
  writesReport: boolean,
): Promise<{ result: PieceResult } | LeftOut> {
  try {
    const { result, report, seconds } = await ask(request);
    if (writesReport)
      fs.writeFileSync(
        path.join(outputFolder, `${fileNameOf(request.name)}.md`),
        report,
      );
    console.log(
      `${request.name}: ${result.events} events, ${seconds.toFixed(1)} s`,
    );
    return { result };
  } catch (error) {
    console.log(`${request.name}: failed, ${String(error)}`);
    return {
      name: request.name,
      reason: `the analysis failed: ${String(error)}`,
    };
  }
}

function requestOf(
  piece: ReferencePiece,
  paths: Planned["paths"],
  extraction: string,
  options: Options & Readonly<{ engineOutput: EngineOutput }>,
): PieceRequest {
  return {
    name: piece.name,
    kind: piece.kind,
    extraction,
    experts: piece.analyses.experts.map((each, index) => {
      const file = paths.analyses[index] ?? "";
      return {
        name: each.name,
        text: correctedAnalysis(file, fs.readFileSync(file, "utf8")),
        cadenceTable:
          each.name === "DCML" ? cadenceTableOf(file, options) : undefined,
        marksPhraseEnds: each.marksPhraseEnds ?? false,
      };
    }),
    ends: piece.ends,
    measures: options.measures,
    engineOutput: options.engineOutput,
  };
}

/** DCML's harmonies table for the movement whose analysis is the file, named by the movement's `remote.json`, if both are there. */
function cadenceTableOf(
  analysis: string,
  options: Options,
): string | undefined {
  const remote = path.join(path.dirname(analysis), "remote.json");
  const folder =
    options.dcml ?? path.join(options.corpus ?? "", "..", "..", "dcml");
  if (!fs.existsSync(remote)) return undefined;
  const file = dcmlHarmoniesFileOf(fs.readFileSync(remote, "utf8"));
  const table = file === undefined ? undefined : path.join(folder, file);
  return table !== undefined && fs.existsSync(table)
    ? correctedHarmoniesTable(analysis, fs.readFileSync(table, "utf8"))
    : undefined;
}

/** The name a piece's extraction is kept under: its folder for this folder's own scores, as before, and its root and folder otherwise. */
const cacheNameOf = (piece: ReferencePiece) =>
  piece.score.root === "Local"
    ? piece.folder
    : fileNameOf(`${piece.score.root} ${piece.folder}`);

/** The summary's section by kind, for the console. */
const byKindOf = (summary: string) =>
  summary.slice(
    summary.indexOf("## By kind"),
    summary.indexOf("## Single ideas at the moments"),
  );

/** Rounds lengths in whole notes, so that the JSON does not change with the order in which they were added. */
function rounded(_key: string, value: unknown): unknown {
  return typeof value === "number" ? Number(value.toFixed(6)) : value;
}

try {
  await main(optionsOf(process.argv.slice(2)));
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
