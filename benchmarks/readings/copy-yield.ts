/**
 * How many chords the engine offers only as chords offered behind others (copies) at each moment, in hindsight, and how often such a chord is an expert's,
 * over the time the experts name the same chord and over the time they name different ones, for all copies, by the relation of each copy's rule, and by rule.
 * With one expert, all of the expert's time counts as agreeing.
 */
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  type ChordHypothesis,
  type Hypothesis,
  isChordReading,
  rulesOfferingBehind,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { pitchClassOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import type { ComparedSpan } from "../analysts/analyst-comparison.ts";
import type { PlacedLabel } from "../references/place-labels.ts";
import type { ExpertLabel } from "../references/read-roman-text.ts";
import { ALL_COPIES, relationOf } from "./copy-relations.ts";
import { ofKindAt } from "./hypothesis-index.ts";
import { readsChordReadingAs } from "./same-reading.ts";
import { isShownAt } from "./shown-at.ts";
import { stretchesOf } from "./time-agreement.ts";

/** A stretch over which the experts' chords stay the same, whether they agree on it, and each expert's label there. */
export type YieldPlace = Readonly<{
  onset: number;
  end: number;
  agreement: "Agree" | "Differ";
  labels: readonly Pick<ExpertLabel, "key" | "chord">[];
}>;

/**
 * Time in whole notes, and summed over its moments, weighted by time, for each group of copies (all of them, each relation, each rule):
 * the distinct chords that only copies of the group offer, and those of them that are an expert's chord.
 */
export type CopyTally = Readonly<{
  time: number;
  chords: Readonly<Record<string, number>>;
  experts: Readonly<Record<string, number>>;
}>;

export type CopyYield = Readonly<{ agree: CopyTally; differ: CopyTally }>;

type Reading = Pick<Snapshot, "hypotheses" | "rankings">;

const NO_COPIES: CopyTally = { time: 0, chords: {}, experts: {} };

/** A cadential six-four written as I by one expert and as V by the other counts as the same chord. */
export function yieldPlacesOfSpans(
  spans: readonly ComparedSpan[],
): readonly YieldPlace[] {
  return spans.map((span) => ({
    onset: span.start,
    end: span.end,
    agreement:
      span.chord || span.disagreement === "CadentialSixFour"
        ? "Agree"
        : "Differ",
    labels: [span.first, span.second],
  }));
}

export function yieldPlacesOfLabels(
  labels: readonly PlacedLabel[],
): readonly YieldPlace[] {
  return labels
    .filter((label) => label.chord !== undefined)
    .map((label) => ({
      onset: label.onset,
      end: label.end,
      agreement: "Agree",
      labels: [label],
    }));
}

/** The copies' yield over the places, from the last snapshot of the passage, given each event's onset. */
export function copyYieldOf(
  places: readonly YieldPlace[],
  last: Reading | undefined,
  eventOnsets: readonly number[],
): CopyYield {
  let agree = NO_COPIES;
  let differ = NO_COPIES;
  for (const place of places)
    for (const { event, length } of stretchesOf(place, eventOnsets)) {
      const tally = momentOf(last, place.labels, { event, length });
      if (place.agreement === "Agree") agree = summed([agree, tally]);
      else differ = summed([differ, tally]);
    }
  return { agree, differ };
}

function momentOf(
  reading: Reading | undefined,
  labels: YieldPlace["labels"],
  { event, length }: Readonly<{ event: number; length: number }>,
): CopyTally {
  const chords: Record<string, number> = {};
  const experts: Record<string, number> = {};
  for (const offering of copyGroupsAt(reading, event)) {
    const groups = new Set(offering.flatMap(groupsOf));
    const isExperts = (group: string) =>
      offering.some(
        (each) =>
          groupsOf(each).includes(group) &&
          labels.some((label) => readsChordReadingAs(each, label, event)),
      );
    for (const group of groups) {
      chords[group] = (chords[group] ?? 0) + length;
      if (isExperts(group)) experts[group] = (experts[group] ?? 0) + length;
    }
  }
  return { time: length, chords, experts };
}

/** For each distinct chord, by root and quality, that the screen shows at the event only as copies, those copies. */
function copyGroupsAt(
  reading: Reading | undefined,
  event: number,
): readonly (readonly ChordHypothesis[])[] {
  if (reading === undefined) return [];
  const byName = new Map<string, Hypothesis[]>();
  for (const each of ofKindAt(reading.hypotheses, "ChordReading", event))
    if (isChordReading(each) && isShownAt(reading, each, event)) {
      const name = `${pitchClassOf(each.chord.root)} ${each.chord.quality}`;
      byName.set(name, [...(byName.get(name) ?? []), each]);
    }
  return [...byName.values()].flatMap((offering) =>
    offering.every(isCopy) ? [offering as ChordHypothesis[]] : [],
  );
}

const isCopy = (each: Hypothesis) =>
  each.kind === "Chord" && each.behind !== undefined;

/**
 * The groups a copy counts in: all copies, the relation of the rule that ranks it, and every rule that offers it.
 * A copy several rules offer is counted once in the totals and by relation, and under each of its rules.
 */
const groupsOf = (copy: ChordHypothesis): readonly string[] => {
  const rule = copy.behind?.rule ?? "";
  return [ALL_COPIES, relationOf(rule), ...rulesOfferingBehind(copy)];
};

export function summedCopyYields(all: readonly CopyYield[]): CopyYield {
  return {
    agree: summed(all.map((each) => each.agree)),
    differ: summed(all.map((each) => each.differ)),
  };
}

function summed(all: readonly CopyTally[]): CopyTally {
  const add = (into: Record<string, number>, from: Record<string, number>) => {
    for (const [group, time] of Object.entries(from))
      into[group] = (into[group] ?? 0) + time;
    return into;
  };
  return all.reduce(
    (sum, each) => ({
      time: sum.time + each.time,
      chords: add({ ...sum.chords }, each.chords),
      experts: add({ ...sum.experts }, each.experts),
    }),
    NO_COPIES,
  );
}
