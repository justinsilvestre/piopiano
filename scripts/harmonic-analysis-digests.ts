/**
 * Guards the harmonic analysis engine's conclusions while its code changes.
 * Runs the engine on a fixed set of passages and hashes each event's snapshot.
 * Maps, sets, and objects are written in sorted order, so the hashes do not see a change in the order of their contents.
 * The music heard is left out, since it comes from the observations rather than from the engine's conclusions.
 *
 * Usage: node scripts/harmonic-analysis-digests.ts [record|check] [name ...]
 * `record` writes each passage's digests to `.cache/harmonic-analysis-digests/<name>.json`, with the commit they were recorded on and whether the working tree had changes.
 * `check`, the default, compares them with those recorded and names the first event at which each passage differs.
 * Names, when given, keep only the passages whose names contain one of them. A passage whose score is not on this machine is skipped.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { steps as clementiSteps } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatinaSteps.ts";
import { pathWithDetour } from "#state/harmonicAnalysis/detour.ts";
import {
  analyse,
  type Snapshot,
} from "#state/harmonicAnalysis/engine/engine.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import type { Step } from "#state/score/step.ts";
import { canonicalText } from "./canonical-text.ts";
import { passageFrom } from "./passage-from-spec.ts";

const ROOT = path.join(import.meta.dirname, "..");
const OUTPUT = path.join(ROOT, ".cache", "harmonic-analysis-digests");
const STEPS = path.join(ROOT, ".cache", "tension-experiment", "steps");
const EXTRACTED = path.join(
  ROOT,
  "benchmarks",
  "reference-scores",
  ".extracted",
);
const REFERENCES = [
  "bach-wtc1-prelude-01",
  "bach-wtc1-prelude-02",
  "bach-wtc1-prelude-12",
  "bach-wtc1-prelude-16",
  "bach-wtc1-prelude-19",
  "chopin-op28-20",
];
const MODES = ["record", "check"];

/** A passage to analyse, with the file its steps are read from, if any, and how many measures or events of it to keep. */
type Source = Readonly<{
  name: string;
  file?: string;
  measures?: number;
  events?: number;
}>;

type Recorded = Readonly<{
  commit: string;
  isDirty: boolean;
  hashes: readonly string[];
}>;

function main([mode = "check", ...names]: readonly string[]): void {
  if (!MODES.includes(mode)) {
    failed(`Unknown mode "${mode}".`);
    return;
  }
  const chosen = sources().filter(
    (each) =>
      names.length === 0 || names.some((name) => each.name.includes(name)),
  );
  const available = chosen.filter(isAvailable);
  if (available.length === 0) {
    failed("No passage was analysed.");
    return;
  }
  mkdirSync(OUTPUT, { recursive: true });
  const kept = available.map((source) => isKept(mode, source));
  if (kept.includes(false)) process.exitCode = 1;
}

function sources(): readonly Source[] {
  return [
    { name: "clementi-op36-no1" },
    ...["bach-prelude1", "chopin-op28-20", "mozart-minuet-k2"].map((name) => ({
      name: `steps-${name}`,
      file: path.join(STEPS, `${name}.json`),
    })),
    ...REFERENCES.map((name) => ({
      name: `${name}-m8`,
      file: path.join(EXTRACTED, `${name}.json`),
      measures: 8,
    })),
    // Long enough for a key to end at the event it begins at, which no eight-measure passage here reaches.
    {
      name: "bach-wtc1-prelude-23-e54",
      file: path.join(EXTRACTED, "bach-wtc1-prelude-23.json"),
      events: 54,
    },
    {
      name: "chopin-mazurka-op24-1",
      file: path.join(EXTRACTED, "chopin_mazurkas--BI89-1op24-1.json"),
    },
  ];
}

function isAvailable({ name, file }: Source): boolean {
  if (file === undefined || existsSync(file)) return true;
  console.log(
    `${name}: skipped, since ${path.relative(ROOT, file)} is missing`,
  );
  return false;
}

function stepsOf({ file, measures, events }: Source): readonly Step[] {
  if (file === undefined) return clementiSteps;
  const spec = measures === undefined ? file : `${file}:${measures}`;
  return passageFrom(spec).steps.slice(0, events);
}

function hashesOf(source: Source): readonly string[] {
  const started = performance.now();
  const snapshots = analyse(observe(stepsOf(source)));
  const seconds = ((performance.now() - started) / 1000).toFixed(2);
  console.log(`${source.name}: ${snapshots.length} events in ${seconds} s`);
  return snapshots.map(hashOf);
}

/** The hash of what the snapshot says, leaving out what the engine read it from: the music heard and how late each note may be answered. */
function hashOf({ heard: _, reaches: __, ...snapshot }: Snapshot): string {
  const content = { ...snapshot, rankings: withPaths(snapshot.rankings) };
  return createHash("sha256").update(canonicalText(content)).digest("hex");
}

/**
 * The rankings with each alternative's whole path, as the snapshots held them when the digests were first recorded.
 * Shortfalls by place are left out, as they add no conclusion: the least of them is each hypothesis's single shortfall, which is kept.
 */
function withPaths(rankings: Snapshot["rankings"]) {
  return Object.fromEntries(
    Object.entries(rankings).map(
      ([kind, { alternatives, shortfallsByPlace: _, ...ranking }]) => [
        kind,
        {
          ...ranking,
          alternatives: alternatives.map(({ detour, ...alternative }) => ({
            ...alternative,
            path: pathWithDetour(ranking.best, detour),
          })),
        },
      ],
    ),
  );
}

/** Records the passage's digests, or compares them with those recorded, and tells whether they are kept as recorded. */
function isKept(mode: string, source: Source): boolean {
  const file = path.join(OUTPUT, `${source.name}.json`);
  const hashes = hashesOf(source);
  if (mode === "record") {
    writeFileSync(file, JSON.stringify({ ...treeState(), hashes }));
    return true;
  }
  if (!existsSync(file)) return reported(source.name, "nothing recorded");
  const recorded: Recorded = JSON.parse(readFileSync(file, "utf8"));
  console.log(`  compared with ${describedTree(recorded)}`);
  const event = firstDifference(recorded.hashes, hashes);
  return (
    event === undefined || reported(source.name, `differs at event ${event}`)
  );
}

/** The commit checked out, and whether the working tree has changes beside it. */
function treeState(): Omit<Recorded, "hashes"> {
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).trim();
  return {
    commit: git("rev-parse", "HEAD"),
    isDirty: git("status", "--porcelain") !== "",
  };
}

function describedTree({ commit, isDirty }: Recorded): string {
  const changes = isDirty
    ? "with uncommitted changes"
    : "with no other changes";
  return `what was recorded on ${commit.slice(0, 7)} ${changes}`;
}

function firstDifference(
  recorded: readonly string[],
  hashes: readonly string[],
): number | undefined {
  const length = Math.max(recorded.length, hashes.length);
  for (let event = 0; event < length; event++)
    if (recorded[event] !== hashes[event]) return event;
  return undefined;
}

function reported(name: string, problem: string): false {
  console.error(`  ${name}: ${problem}`);
  return false;
}

function failed(problem: string): void {
  console.error(problem);
  process.exitCode = 1;
}

main(process.argv.slice(2));
