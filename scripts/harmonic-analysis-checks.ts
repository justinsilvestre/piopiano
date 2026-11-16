/**
 * Runs the harmonic analysis engine on passages and reports the checks that need no expert analysis to compare against:
 * how the music answered what the likeliest way of hearing expects, rule by rule, with each place a rule worded "almost always" was gone against;
 * whether each cadence brings the music to rest; the notes outside their chords that were not left by step; the events with no chord or key;
 * and how the rival ways of hearing compare by expectations met.
 *
 * Usage: node scripts/harmonic-analysis-checks.ts [file[:measures] ...]
 * Each file holds score steps as JSON, either as an array or as an extraction with a `steps` field, such as those under `.cache/built-in-extractions`.
 * `:measures` keeps only that many measures from the start. Without arguments the script reads the opening of Clementi's Sonatina, Op. 36 No. 1.
 * Each report is printed and written to `.cache/harmonic-analysis-checks/<name>.md`.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { steps as clementiSteps } from "#state/harmonicAnalysis/clementiSonatinaSteps.ts";
import {
  goneAgainstStrongly,
  likeliestScoreOf,
  rivalScoresOf,
  type ScoreLine,
  scorecardOf,
  totalAtStrength,
} from "#state/harmonicAnalysis/engine/checksOfExpectations.ts";
import {
  cadenceFallsOf,
  eventsWithoutReading,
  failsToFall,
  instabilitiesOf,
  notesNeverResolved,
} from "#state/harmonicAnalysis/engine/checksOfInstability.ts";
import {
  analyse,
  type Snapshot,
} from "#state/harmonicAnalysis/engine/engine.ts";
import { expectationsHeard } from "#state/harmonicAnalysis/engine/expectationsHeard.ts";
import { likeliestWayOfHearing } from "#state/harmonicAnalysis/engine/wayOfHearing.ts";
import {
  type Observations,
  observe,
} from "#state/harmonicAnalysis/observations/observations.ts";
import { nameOf } from "#state/harmonicAnalysis/observations/pitch.ts";
import type { Step } from "#state/score/step.ts";

const OUTPUT = path.join(
  import.meta.dirname,
  "..",
  ".cache",
  "harmonic-analysis-checks",
);

type Passage = Readonly<{ name: string; steps: readonly Step[] }>;

function main(specs: readonly string[]): void {
  const passages =
    specs.length > 0
      ? specs.map(passageFrom)
      : [{ name: "clementi-op36-no1", steps: clementiSteps }];
  mkdirSync(OUTPUT, { recursive: true });
  for (const passage of passages) {
    const report = reportOf(passage);
    writeFileSync(path.join(OUTPUT, `${passage.name}.md`), report);
    console.log(report);
  }
}

/** Reads the steps a `file[:measures]` argument names, up to the first repeat and to the number of measures given. */
function passageFrom(spec: string): Passage {
  const [, file = spec, limit] = /^(.*?)(?::(\d+))?$/.exec(spec) ?? [];
  const parsed = withoutNulls(JSON.parse(readFileSync(file, "utf8")));
  const all = (
    Array.isArray(parsed) ? parsed : (parsed as { steps: unknown }).steps
  ) as readonly Step[];
  const repeat = all.findIndex(
    (step, index) =>
      index > 0 && step.measureNumber < (all[index - 1]?.measureNumber ?? 0),
  );
  const measures = limit === undefined ? Infinity : Number(limit);
  const steps = all
    .slice(0, repeat < 0 ? all.length : repeat)
    .filter((step) => step.measureIndex < measures)
    .map((step, index) => ({ ...step, index }));
  return { name: path.basename(file).replace(/\.json$/, ""), steps };
}

/** The value with every JSON `null` read as an absent value, as the app's types have it. */
function withoutNulls(value: unknown): unknown {
  if (value === null) return undefined;
  if (Array.isArray(value)) return value.map(withoutNulls);
  if (typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, each]) => [key, withoutNulls(each)]),
  );
}

function reportOf({ name, steps }: Passage): string {
  const observations = observe(steps);
  const started = performance.now();
  const snapshots = analyse(observations);
  const seconds = ((performance.now() - started) / 1000).toFixed(1);
  const last = snapshots.at(-1);
  if (last === undefined) return `# ${name}\n\nNo events.\n`;
  const at = (event: number) => placeOf(observations, event);
  return [
    `# ${name}`,
    `${snapshots.length} events, analysed in ${seconds} s. Everything below is read off the likeliest way of hearing at the last event.`,
    ...expectationSections(observations, last),
    ...instabilitySections(observations, last),
    "## Rival ways of hearing, by expectations",
    "Met and gone against, by how strongly the rule is worded.",
    `- **likeliest**: ${scoreInWords(likeliestScoreOf(last))}`,
    ...rivalScoresOf(last).map(
      (rival) =>
        `- ${rival.kind} \`${rival.hypothesisId}\` (${rival.shortfall.toFixed(1)} behind, from ${at(last.hypotheses.get(rival.hypothesisId)?.start ?? 0)}): ${scoreInWords(rival.lines)}`,
    ),
    "",
  ].join("\n\n");
}

function expectationSections(
  observations: Observations,
  last: Snapshot,
): readonly string[] {
  const way = likeliestWayOfHearing(last.rankings);
  const held = expectationsHeard(last.expectations, last.hypotheses, way);
  const strongly = goneAgainstStrongly(held);
  return [
    "## Expectations by rule",
    [
      "| Rule or definition | Strength | Met | Gone against | Released | Open |",
      "|---|---|---|---|---|---|",
      ...scorecardOf(held).map(
        ({ groundId, strength, counts }) =>
          `| ${groundId} | ${strength ?? ""} | ${counts.Met} | ${counts.GoneAgainst} | ${counts.Released} | ${counts.Open} |`,
      ),
    ].join("\n"),
    '## "Almost always" rules gone against',
    strongly.length === 0
      ? "None."
      : strongly
          .map(
            (each) =>
              `- ${placeOf(observations, each.from)}: ${each.label}, raised by \`${each.raisedBy}\``,
          )
          .join("\n"),
  ];
}

function instabilitySections(
  observations: Observations,
  last: Snapshot,
): readonly string[] {
  const way = likeliestWayOfHearing(last.rankings);
  const at = (event: number) => placeOf(observations, event);
  const falls = cadenceFallsOf(last, way);
  const unresolved = notesNeverResolved(last, way);
  const unread = eventsWithoutReading(last, way);
  const totals = instabilitiesOf(last, way).map((each) => each.total ?? "–");
  return [
    "## Cadences",
    falls.length === 0
      ? "No phrase on the best path is heard to a cadence."
      : falls
          .map(
            (fall) =>
              `- ${at(fall.goal)}: ${fall.cadence.label}, from rest within its key ${fall.atGoal ?? "–"} (just before ${fall.before ?? "–"}, lowest earlier in the phrase ${fall.lowestBefore ?? "–"})${failsToFall(fall) ? " **does not fall**" : ""}`,
          )
          .join("\n"),
    "## Notes outside their chord not left by step",
    unresolved.length === 0
      ? "None."
      : unresolved
          .map((id) => {
            const note = observations.notes[id];
            return note === undefined
              ? ""
              : `${nameOf(note.spelling)} at ${at(note.eventIndex)}`;
          })
          .join("; "),
    "## Events with no chord or no key",
    unread.length === 0 ? "None." : unread.map(at).join("; "),
    "## Instability at each event",
    totals.join(" "),
  ];
}

const STRENGTHS = [
  ["almost always", "AlmostAlways"],
  ["usually", "Usually"],
  ["often", "Often"],
  ["definitions", undefined],
] as const;

function scoreInWords(lines: readonly ScoreLine[]): string {
  return STRENGTHS.map(([words, strength]) => {
    const { Met, GoneAgainst } = totalAtStrength(lines, strength);
    return `${words} ${Met}/${GoneAgainst}`;
  }).join(", ");
}

/** The event's place as a measure number and a beat, counting quarter notes from 1. */
function placeOf(observations: Observations, event: number): string {
  const found = observations.events[event];
  if (found === undefined) return "the end";
  const beat = (found.onset - found.measureStart) * 4 + 1;
  return `m${found.measureNumber} b${Number(beat.toFixed(2))}`;
}

main(process.argv.slice(2));
