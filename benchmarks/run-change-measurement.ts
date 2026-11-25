/**
 * Measures a change to the harmonic analysis engine against a base's baselines, and writes one short verdict file.
 *
 * Usage: node benchmarks/run-change-measurement.ts --base <label> --corpus <When in Rome Corpus folder> [--merge] [--label name] [--threads N] [--works-on Key|Chord|Cadence] [--since commit] [--again]
 *
 * The base's baselines are read from the main checkout's `.cache`: `bench-baselines/core-<base>.json`, `bench-baselines/full-<base>.json`
 * and `label-free-baselines/<base>.json`. In turn, the measurement runs types, Biome on the files changed since the base (or `--since`),
 * the core set, the full set with the engine's output saved (taking the full-run lock first, which allows one full run at a time),
 * the label-free checks, the place-by-place reports for chords and cadences, the rests-on check, and the engine's tests,
 * or with `--merge` the whole test suite. `--threads` sets the full run's threads, 8 unless given.
 * `--works-on` names the layer the change works on, chords unless given.
 *
 * The verdict, `verdict.md`, and every log are written to the main checkout's `.cache/measurements/<label>/`, where the label is
 * the checked-out commit unless `--label` gives another. The summaries are also kept as that label's baselines, and the full run's
 * engine output in `.cache/harmonic-analysis-engine-output-<label>/`.
 * A second measurement of the same commit, with the same `src/`, is refused unless `--again` is given: measure the places it lost
 * on the core set with `--only` instead.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { MeasuredLayer } from "./changes/layer-grounds.ts";
import { checkedOutEngine } from "./runs/engine-version.ts";
import {
  releaseLock,
  releaseOnExit,
  runStep,
  type StepResult,
  skippedStep,
  takeLock,
} from "./runs/measurement-steps.ts";
import {
  type MeasuredFiles,
  verdictMarkdown,
} from "./runs/measurement-verdict.ts";
import { runTimeLine } from "./runs/run-time.ts";

const root = path.join(import.meta.dirname, "..");
const LAYERS = ["Key", "Chord", "Cadence"] as const;
const DEFAULT_THREADS = 8;

type Options = ReturnType<typeof optionsOf>;
type Folders = ReturnType<typeof foldersOf>;

async function main(options: Options) {
  const folders = foldersOf(options);
  refuseRepeat(folders, options);
  fs.rmSync(folders.out, { recursive: true, force: true });
  fs.mkdirSync(folders.logs, { recursive: true });
  releaseOnExit();
  const step = (name: string, command: readonly string[]) =>
    runStep(name, command, { root, logs: folders.logs });
  const steps: StepResult[] = [
    await step("tsc", ["npx", "tsc", "--noEmit"]),
    await biomeStep(options, step),
    await benchStep("core", options, folders, step),
    await fullStep(options, folders, step),
    ...(await labelFreeSteps(options, folders, step)),
    ...(await placeSteps(options, folders, step)),
    fs.existsSync(folders.files.core.after)
      ? await step("rests-on", [
          node,
          "benchmarks/check-rests-on.ts",
          "check",
          folders.files.core.after,
        ])
      : skippedStep("rests-on", "no core run"),
    await step("tests", [
      "npx",
      "vitest",
      "run",
      ...(options.merge ? [] : ["src/state/harmonicAnalysis", "benchmarks"]),
    ]),
  ];
  const verdict = path.join(folders.out, "verdict.md");
  fs.writeFileSync(
    verdict,
    `${verdictMarkdown({
      title: `${options.label} against ${options.base}${options.merge ? " (merge)" : ""}, ${new Date().toISOString().slice(0, 16)}`,
      worksOn: options.worksOn,
      steps,
      files: folders.files,
    })}\n`,
  );
  console.log(`\nVerdict in ${verdict}.`);
}

const node = process.execPath;

function optionsOf(args: readonly string[]) {
  const flagValue = (flag: string) => {
    const at = args.indexOf(flag);
    return at < 0 ? undefined : args[at + 1];
  };
  const base = flagValue("--base");
  const corpus = flagValue("--corpus");
  if (base === undefined || corpus === undefined)
    throw new Error(
      "Give the base's label (--base) and the When in Rome Corpus folder (--corpus).",
    );
  const worksOn = flagValue("--works-on") ?? "Chord";
  if (!LAYERS.some((each) => each === worksOn))
    throw new Error(`--works-on takes one of ${LAYERS.join(", ")}.`);
  return {
    base,
    corpus,
    merge: args.includes("--merge"),
    again: args.includes("--again"),
    label: flagValue("--label") ?? git(["rev-parse", "--short=8", "HEAD"]),
    since: flagValue("--since") ?? base,
    threads: Number(flagValue("--threads") ?? DEFAULT_THREADS),
    worksOn: worksOn as MeasuredLayer,
  };
}

/** Where the baselines, the shared data and the results are: all in the main checkout, which every worktree shares. */
function foldersOf(options: Options) {
  const main = path.dirname(
    git(["rev-parse", "--path-format=absolute", "--git-common-dir"]),
  );
  const cache = path.join(main, ".cache");
  const out = path.join(cache, "measurements", options.label);
  const baselines = path.join(cache, "bench-baselines");
  const labelFree = path.join(cache, "label-free-baselines");
  const files: MeasuredFiles = {
    core: {
      before: path.join(baselines, `core-${options.base}.json`),
      after: path.join(out, "core.json"),
    },
    full: {
      before: path.join(baselines, `full-${options.base}.json`),
      after: path.join(out, "full.json"),
    },
    labelFree: {
      before: path.join(labelFree, `${options.base}.json`),
      after: path.join(out, "label-free.json"),
    },
  };
  for (const { before } of Object.values(files))
    if (!fs.existsSync(before))
      throw new Error(`The base's baseline ${before} is missing.`);
  return {
    main,
    cache,
    out,
    logs: path.join(out, "logs"),
    baselines,
    labelFree,
    files,
  };
}

/** Throws where this commit, with the same `src/`, has had its full run already, unless asked to run it again. */
function refuseRepeat(folders: Folders, options: Options) {
  const record = fullRunRecordOf(folders);
  if (!fs.existsSync(record) || options.again) return;
  throw new Error(
    `The full set was already run on this commit: ${fs.readFileSync(record, "utf8").trim()}\n` +
      `Measure the places it lost on the core set instead, piece by piece:\n` +
      `  node benchmarks/run-analysis-agreement.ts <corpus> --set core --only "<piece>" --tavern … --scores … --beethoven …\n` +
      "and give --again only for a version you mean to keep.",
  );
}

function fullRunRecordOf(folders: Folders): string {
  const engine = checkedOutEngine(root);
  const name = engine.hasUncommittedChanges
    ? `${engine.commit}-${engine.sourceTree}`
    : engine.commit;
  return path.join(folders.cache, "measurements", "full-runs", name);
}

type Step = (name: string, command: readonly string[]) => Promise<StepResult>;

/** Biome on the files changed since the base, committed or not, leaving out the benchmark's JSON data files. */
async function biomeStep(options: Options, step: Step): Promise<StepResult> {
  const patterns = ["*.ts", "*.tsx", "*.css", "*.json"];
  const changed = [
    ...git([
      "diff",
      "--name-only",
      "--diff-filter=d",
      options.since,
      "--",
      ...patterns,
    ]).split("\n"),
    ...git([
      "ls-files",
      "--others",
      "--exclude-standard",
      "--",
      ...patterns,
    ]).split("\n"),
  ].filter((file) => file !== "" && !/^benchmarks\/[^/]*\.json$/.test(file));
  return changed.length === 0
    ? skippedStep("biome", "no file changed")
    : step("biome", ["npx", "biome", "check", ...new Set(changed)]);
}

/** Runs the benchmark on a set and keeps its summary in the results and as the label's baseline. */
async function benchStep(
  set: "core" | "full",
  options: Options,
  folders: Folders,
  step: Step,
  more: readonly string[] = [],
): Promise<StepResult> {
  const result = await step(set, [
    node,
    "benchmarks/run-analysis-agreement.ts",
    options.corpus,
    "--set",
    set,
    "--tavern",
    path.join(folders.cache, "tavern-scores"),
    "--scores",
    path.join(folders.main, "benchmarks", "reference-scores"),
    "--beethoven",
    path.join(folders.cache, "beethoven-scores"),
    ...more,
  ]);
  if (result.exit !== 0) return result;
  const summary = path.join(
    root,
    ".cache",
    "harmonic-analysis-agreement",
    "summary.json",
  );
  fs.copyFileSync(summary, folders.files[set].after);
  fs.copyFileSync(
    summary,
    path.join(folders.baselines, `${set}-${options.label}.json`),
  );
  return result;
}

/** The full run, under the lock, with the engine's output saved; records that this commit has had it. */
async function fullStep(
  options: Options,
  folders: Folders,
  step: Step,
): Promise<StepResult> {
  const lock = path.join(folders.cache, "full-run.lock");
  if (!(await takeLock(lock)))
    return skippedStep("full", `${lock} was never free in an hour`);
  try {
    const result = await benchStep("full", options, folders, step, [
      "--threads",
      String(options.threads),
      "--save",
      "--saved",
      path.join(
        folders.cache,
        `harmonic-analysis-engine-output-${options.label}`,
      ),
    ]);
    if (result.exit !== 0) return result;
    const record = fullRunRecordOf(folders);
    fs.mkdirSync(path.dirname(record), { recursive: true });
    fs.writeFileSync(
      record,
      `${new Date().toISOString()}, measured as ${options.label}, verdict in ${folders.out}\n`,
    );
    const { runTime } = JSON.parse(
      fs.readFileSync(folders.files.full.after, "utf8"),
    );
    if (runTime !== undefined) console.log(`Full run: ${runTimeLine(runTime)}`);
    return result;
  } finally {
    releaseLock();
  }
}

async function labelFreeSteps(
  options: Options,
  folders: Folders,
  step: Step,
): Promise<StepResult[]> {
  const run = await step("label-free", [
    node,
    "scripts/run-label-free-checks.ts",
  ]);
  if (run.exit !== 0)
    return [
      run,
      skippedStep("label-free-compare", "the label-free checks failed"),
    ];
  const summary = path.join(
    root,
    ".cache",
    "harmonic-analysis-spread",
    "summary.json",
  );
  fs.copyFileSync(summary, folders.files.labelFree.after);
  fs.copyFileSync(
    summary,
    path.join(folders.labelFree, `${options.label}.json`),
  );
  const { before, after } = folders.files.labelFree;
  return [
    run,
    await step("label-free-compare", [
      node,
      "benchmarks/compare-summaries.ts",
      before,
      after,
      "--changed",
    ]),
  ];
}

/** The place-by-place reports, core and full, for chords and for cadences. */
async function placeSteps(
  options: Options,
  folders: Folders,
  step: Step,
): Promise<StepResult[]> {
  const results: StepResult[] = [];
  for (const set of ["core", "full"] as const)
    for (const layer of ["Chord", "Cadence"] as const) {
      const name = `places-${set}-${layer.toLowerCase()}`;
      const { before, after } = folders.files[set];
      results.push(
        fs.existsSync(after)
          ? await step(name, [
              node,
              "benchmarks/compare-places.ts",
              before,
              after,
              "--works-on",
              layer,
              "--commit",
              options.label,
              "--permitted",
              "benchmarks/permitted-losses.json",
            ])
          : skippedStep(name, `no ${set} run`),
      );
    }
  return results;
}

const git = (args: readonly string[]) =>
  execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();

try {
  await main(optionsOf(process.argv.slice(2)));
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  releaseLock();
  process.exitCode = 1;
}
