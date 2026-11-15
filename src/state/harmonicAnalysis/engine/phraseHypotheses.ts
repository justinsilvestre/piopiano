/**
 * Phrases. A phrase opens at the start of the passage, or where a phrase before it ended, and ends with a cadence:
 * one phrase is heard for each cadence goal that begins after it starts, at least the assumed fewest measures later.
 * Since both books define a phrase by its cadence, every cadence other than an evaded one may end one; the phrase ends with the cadence's goal chord.
 * Its fit is half for ending with a cadence and half for holding no other cadence that ends inside it.
 */

import { assumptions } from "#state/harmonicAnalysis/engine/assumptions.ts";
import { withLost } from "#state/harmonicAnalysis/engine/derived.ts";
import type {
  CadenceHypothesis,
  Hypothesis,
  PhraseHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { changedVersions } from "#state/harmonicAnalysis/engine/rebuilding.ts";
import {
  type Changes,
  ofKinds,
} from "#state/harmonicAnalysis/engine/revision.ts";
import type { Heard } from "#state/harmonicAnalysis/observations/heard.ts";
import { phrase } from "#state/harmonicAnalysis/patterns/cadence.ts";

export const phraseConditions = {
  cadence: "It ends with a cadence.",
  noCadenceInside: "No other cadence ends inside it.",
} as const;

/**
 * The phrases the cadences give, once a cadence has changed, and every earlier one they no longer give, closed.
 * A phrase's fit depends on every cadence inside it and where it may begin on the phrases before, so all are worked out again together.
 */
export function derivedPhrases(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  changes: Changes,
): readonly PhraseHypothesis[] {
  const isCadence = (each: Hypothesis) => each.kind === "Cadence";
  if (changedVersions(changes, hypotheses, isCadence).length === 0) return [];
  const cadences = ofKinds(hypotheses, ["Cadence", "Phrase"]).flatMap((each) =>
    each.kind === "Cadence" && isLive(each) && each.cadence !== "Evaded"
      ? [each]
      : [],
  );
  const goals = groupedByGoal(cadences);
  const ends = [...new Set(cadences.flatMap((each) => each.end ?? []))].sort(
    (a, b) => a - b,
  );
  const found = new Map<string, PhraseHypothesis>();
  const starts = new Set([0]);
  for (const start of [0, ...ends]) {
    if (!starts.has(start)) continue;
    for (const [goalStart, ending] of goals) {
      if (goalStart <= start || !isLongEnough(heard, start, goalStart))
        continue;
      const hypothesis = phraseOf(start, ending, ends);
      found.set(hypothesis.id, hypothesis);
      if (hypothesis.end !== undefined) starts.add(hypothesis.end);
    }
  }
  return withLost(
    hypotheses,
    found,
    (each): each is PhraseHypothesis =>
      each.kind === "Phrase" && each.pattern === phrase,
  );
}

/** How many measures the phrase spans, counting the measure its goal begins in. */
export function measuresOf(heard: Heard, phrase: PhraseHypothesis): number {
  const first = heard.events[phrase.start];
  const goal = heard.events[phrase.goal];
  return first === undefined || goal === undefined
    ? 0
    : goal.measureNumber - first.measureNumber + 1;
}

/** Whether phrases are near enough in length, as the analysis assumes, to be heard in a pair or group together. */
export function areComparableInLength(
  heard: Heard,
  phrases: readonly PhraseHypothesis[],
): boolean {
  const lengths = phrases.map((each) => measuresOf(heard, each));
  return (
    Math.max(...lengths) <=
    assumptions.longestPhraseRatioInAGroup * Math.min(...lengths)
  );
}

/** The cadences by the event their goal chord begins at. */
function groupedByGoal(
  cadences: readonly CadenceHypothesis[],
): ReadonlyMap<number, readonly CadenceHypothesis[]> {
  const groups = new Map<number, CadenceHypothesis[]>();
  for (const each of cadences)
    groups.set(each.start, [...(groups.get(each.start) ?? []), each]);
  return groups;
}

/** Whether the phrase spans at least the assumed fewest measures, counting the measure its goal begins in. */
function isLongEnough(heard: Heard, start: number, goalStart: number): boolean {
  const first = heard.events[start];
  const goal = heard.events[goalStart];
  return (
    first !== undefined &&
    goal !== undefined &&
    goal.measureNumber - first.measureNumber + 1 >=
      assumptions.fewestMeasuresInAPhrase
  );
}

function phraseOf(
  start: number,
  cadences: readonly CadenceHypothesis[],
  ends: readonly number[],
): PhraseHypothesis {
  const goalStart = (cadences[0] as CadenceHypothesis).start;
  const isOpen = cadences.some((each) => each.end === undefined);
  const end = isOpen
    ? undefined
    : Math.max(...cadences.map((each) => each.end ?? 0));
  const inside = ends.filter((each) => each > start && each < goalStart);
  return {
    kind: "Phrase",
    id: `phrase:${start}:${goalStart}`,
    layer: "Phrase",
    label: "Phrase",
    claim: `A phrase, ending with ${cadences.length === 1 ? "a cadence" : "one of the cadences"} heard at its goal.`,
    pattern: phrase,
    start,
    end,
    status: isOpen ? "Open" : "Ended",
    support: inside.length === 0 ? 1 : 1 / 2,
    restsOn: cadences.map((each) => each.id),
    reasons: [
      { condition: phraseConditions.cadence, isMet: true, noteIds: [] },
      {
        condition: phraseConditions.noCadenceInside,
        isMet: inside.length === 0,
        noteIds: [],
      },
    ],
    cadenceIds: cadences.map((each) => each.id),
    goal: goalStart,
  };
}
