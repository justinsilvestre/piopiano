/**
 * Phrases. A phrase opens at the start of the passage, or where a phrase before it that is not unlikely ended, and ends with a cadence:
 * one phrase is heard for each cadence goal that begins after it starts, at least the assumed fewest measures later.
 * Since both books define a phrase by its cadence, every cadence other than an evaded one may end one; the phrase ends with the cadence's goal chord.
 * Its fit is a quarter for each condition it meets: ending with a cadence, holding no other cadence that ends inside it,
 * not beginning again as it began right after a cadence inside it, and not beginning again as it began at its own goal.
 * Such a return of the opening marks the start of the second phrase of a parallel period (Kostka, Payne & Almén, p. 164),
 * by far the most common kind of period (Burstein & Straus, p. 484), and only sometimes does a phrase's last note begin the next (Kostka, p. 152).
 * A cadence inside counts against a phrase only where its goal begins after the phrase does, and where a phrase ending with it
 * would be no less typical in its length and its goal's beat than the phrase itself: otherwise the music is better heard going on past it.
 * A phrase also ends where the melody pauses: phrase boundaries are heard at long notes and rests
 * (the gap rule of Temperley, The Cognition of Basic Musical Structures, 2001, chapter 3).
 * From the start of the passage, and from where each phrase ends, a phrase under way is heard as well: one that has begun and not yet reached its cadence.
 */

import { assumptions } from "#state/harmonicAnalysis/engine/assumptions.ts";
import { isWaitingForPhrase } from "#state/harmonicAnalysis/engine/cadenceStanding.ts";
import { withLost } from "#state/harmonicAnalysis/engine/derived.ts";
import type {
  CadenceHypothesis,
  Hypothesis,
  PhraseHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  isSameBeginning,
  openingAt,
} from "#state/harmonicAnalysis/engine/melodicMatch.ts";
import {
  isLongEnoughForPhrase,
  measuresBetween,
} from "#state/harmonicAnalysis/engine/phraseLength.ts";
import { changedVersions } from "#state/harmonicAnalysis/engine/rebuilding.ts";
import { reevaluationConditions } from "#state/harmonicAnalysis/engine/reevaluationConditions.ts";
import {
  type Changes,
  ofKinds,
} from "#state/harmonicAnalysis/engine/revision.ts";
import {
  type Heard,
  topAt,
} from "#state/harmonicAnalysis/observations/heard.ts";
import { beatLengthOf } from "#state/harmonicAnalysis/observations/metricWeight.ts";
import {
  phrase,
  phraseBegun,
} from "#state/harmonicAnalysis/patterns/cadence.ts";

export const phraseConditions = {
  cadence: "It ends with a cadence.",
  noCadenceInside: "No other cadence ends inside it.",
  noReturnInside:
    "It does not begin again as it began right after a cadence inside it, as the second phrase of a parallel period would.",
  noReturnAtGoal:
    "The music at its goal does not begin again as the phrase began, as the next phrase would.",
  pause:
    "The melody pauses where it ends, on a note at least a beat long and no shorter than the one before.",
  begun: "It begins where the passage does, or where a phrase before it ends.",
  noCadenceYet:
    "The music has not gone on past a cadence that would close a phrase of typical length from here.",
} as const;

/**
 * The phrases the cadences give, once a cadence or a phrase has changed, and every earlier one they no longer give, closed.
 * A phrase's fit depends on every cadence inside it and where it may begin on the phrases before, so all are worked out again together.
 * A cadence set aside for want of a likely phrase still gives its phrases, so that they can be weighed again.
 */
export function derivedPhrases(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  changes: Changes,
  bestBefore: ReadonlySet<string>,
): readonly PhraseHypothesis[] {
  const isInput = (each: Hypothesis): each is Hypothesis =>
    each.kind === "Cadence" ||
    (each.kind === "Phrase" && each.pattern === phrase);
  if (
    changedVersions(changes, hypotheses, isInput).length === 0 &&
    !hasMeasureTurnedAfterCadence(heard, hypotheses) &&
    hypotheses.has(underWayId(0)) &&
    !isFollowedByNothing(hypotheses, bestBefore)
  )
    return [];
  const cadences = ofKinds(hypotheses, ["Cadence", "Phrase"]).flatMap((each) =>
    each.kind === "Cadence" &&
    (isLive(each) || isWaitingForPhrase(each)) &&
    each.cadence !== "Evaded"
      ? [each]
      : [],
  );
  const goals = groupedByGoal(cadences);
  const ends = [
    ...new Set(cadences.flatMap((each) => each.goalEnd ?? [])),
  ].sort((a, b) => a - b);
  const found = new Map<string, PhraseHypothesis>();
  const starts = new Set([0]);
  for (const start of [0, ...ends]) {
    if (!starts.has(start)) continue;
    for (const [goalStart, ending] of goals) {
      if (goalStart <= start || !isLongEnoughForPhrase(heard, start, goalStart))
        continue;
      const hypothesis = phraseOf(heard, start, ending, cadences);
      found.set(hypothesis.id, hypothesis);
      // The next phrase begins where one that is not unlikely, nor only being weighed again, ends.
      if (hypothesis.end !== undefined && !isInDoubt(hypotheses, hypothesis))
        starts.add(hypothesis.end);
    }
  }
  // A phrase is under way from the start of the passage, and from where a phrase on the best path at the event before ends.
  // One already heard stays while a phrase that ends where it begins is not unlikely.
  const isFollowed = (each: PhraseHypothesis) =>
    bestBefore.has(each.id) ||
    (hypotheses.has(underWayId(each.end ?? -1)) &&
      hypotheses.get(each.id)?.status !== "Unlikely");
  const endsToFollow = new Set(
    [...found.values()].flatMap((each) =>
      each.end !== undefined && isFollowed(each) ? [each.end] : [],
    ),
  );
  for (const start of [0, ...endsToFollow]) {
    if (start > heard.eventIndex) continue;
    const hypothesis = phraseUnderWay(heard, start, cadences);
    found.set(hypothesis.id, hypothesis);
  }
  return withLost(
    hypotheses,
    found,
    (each): each is PhraseHypothesis =>
      each.kind === "Phrase" &&
      (each.pattern === phrase || each.pattern === phraseBegun),
  );
}

/** How many measures the phrase spans, counting the measure its goal begins in. */
export function measuresOf(heard: Heard, phrase: PhraseHypothesis): number {
  return measuresBetween(heard, phrase.start, phrase.goal);
}

/**
 * Whether the latest event is the first a whole measure after a cadence's goal begins or ends,
 * which is when the measure from there can be compared with a phrase's opening.
 */
function hasMeasureTurnedAfterCadence(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
): boolean {
  const latest = heard.events[heard.eventIndex];
  const before = heard.events[heard.eventIndex - 1];
  if (latest === undefined) return false;
  return ofKinds(hypotheses, ["Cadence"]).some((each) =>
    (each.kind === "Cadence" ? [each.goalStart, each.goalEnd] : []).some(
      (index) => {
        const event = index === undefined ? undefined : heard.events[index];
        if (event === undefined) return false;
        const whole = event.onset + event.measureLength;
        return latest.onset >= whole && (before?.onset ?? -1) < whole;
      },
    ),
  );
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
    groups.set(each.goalStart, [...(groups.get(each.goalStart) ?? []), each]);
  return groups;
}

function phraseOf(
  heard: Heard,
  start: number,
  cadences: readonly CadenceHypothesis[],
  all: readonly CadenceHypothesis[],
): PhraseHypothesis {
  const { goalStart } = cadences[0] as CadenceHypothesis;
  const isOpen = cadences.some((each) => each.goalEnd === undefined);
  const end = isOpen
    ? undefined
    : Math.max(...cadences.map((each) => each.goalEnd ?? 0));
  const own = typicalityCost(heard, start, goalStart);
  const inside = [
    ...new Set(
      all
        .filter(
          (each) =>
            isLive(each) &&
            each.goalStart > start &&
            each.goalEnd !== undefined &&
            each.goalEnd < goalStart &&
            typicalityCost(heard, start, each.goalStart) <= own,
        )
        .flatMap((each) => each.goalEnd ?? []),
    ),
  ];
  const goalOnset = heard.events[goalStart]?.onset ?? heard.time;
  const isReturnedInside = inside.some((each) =>
    isOpeningReturnedAt(heard, start, each, goalOnset),
  );
  const isReturnedAtGoal = isOpeningReturnedAt(
    heard,
    start,
    goalStart,
    heard.time,
  );
  const pauses = end === undefined ? undefined : pausesBefore(heard, end);
  const met =
    1 +
    (inside.length === 0 ? 1 : 0) +
    (isReturnedInside ? 0 : 1) +
    (isReturnedAtGoal ? 0 : 1) +
    (pauses === true ? 1 : 0);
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
    fit: met / 5,
    restsOn: cadences.map((each) => each.id),
    reasons: [
      { condition: phraseConditions.cadence, isMet: true, noteIds: [] },
      {
        condition: phraseConditions.noCadenceInside,
        isMet: inside.length === 0,
        noteIds: [],
      },
      {
        condition: phraseConditions.noReturnInside,
        isMet: !isReturnedInside,
        noteIds: [],
      },
      {
        condition: phraseConditions.noReturnAtGoal,
        isMet: !isReturnedAtGoal,
        noteIds: [],
      },
      {
        condition: phraseConditions.pause,
        isMet: pauses === true,
        ...(pauses === undefined ? { isPending: true } : {}),
        noteIds: [],
      },
    ],
    cadenceIds: cadences.map((each) => each.id),
    goal: goalStart,
  };
}

/**
 * The phrase under way from the event: begun there, with no cadence yet. Once the music goes on past the goal of a cadence that would close
 * a phrase of typical length from where it began, the phrase is better heard as closed there, and more so if the music then begins again as the phrase did.
 * A conclusive cadence, authentic or plagal (Kostka, Payne & Almén, p. 149), closes it as its tonic arrives; a progressive one only once its goal chord has ended.
 */
function phraseUnderWay(
  heard: Heard,
  start: number,
  cadences: readonly CadenceHypothesis[],
): PhraseHypothesis {
  const passed = cadences.filter(
    (each) =>
      isLive(each) &&
      each.goalStart > start &&
      (each.goalEnd !== undefined || isConclusive(each)) &&
      isLongEnoughForPhrase(heard, start, each.goalStart) &&
      typicalityCost(heard, start, each.goalStart) === 0,
  );
  const isReturned = passed.some(
    (each) =>
      each.goalEnd !== undefined &&
      isOpeningReturnedAt(heard, start, each.goalEnd, heard.time),
  );
  return {
    kind: "Phrase",
    id: underWayId(start),
    layer: "Phrase",
    label: "Phrase",
    claim: "A phrase begins here and has not reached its cadence yet.",
    pattern: phraseBegun,
    start,
    end: undefined,
    status: "Open",
    fit: (1 + (passed.length === 0 ? 1 : 0) + (isReturned ? 0 : 1)) / 3,
    restsOn: [],
    reasons: [
      { condition: phraseConditions.begun, isMet: true, noteIds: [] },
      {
        condition: phraseConditions.noCadenceYet,
        isMet: passed.length === 0,
        noteIds: [],
      },
      {
        condition: phraseConditions.noReturnInside,
        isMet: !isReturned,
        noteIds: [],
      },
    ],
    cadenceIds: [],
    // A phrase under way has no goal yet; its start stands in for one.
    goal: start,
  };
}

/** Whether the phrase as held so far is unlikely, or was unlikely and has only been brought back to be weighed again. */
function isInDoubt(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  found: PhraseHypothesis,
): boolean {
  const known = hypotheses.get(found.id);
  return (
    known?.status === "Unlikely" ||
    known?.reasons.some(
      (each) => each.condition === reevaluationConditions.phrasePairing,
    ) === true
  );
}

/** Whether a phrase on the best path at the event before has ended with no phrase under way heard from its end yet. */
function isFollowedByNothing(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  bestBefore: ReadonlySet<string>,
): boolean {
  return [...bestBefore].some((id) => {
    const best = hypotheses.get(id);
    return (
      best?.kind === "Phrase" &&
      best.pattern === phrase &&
      best.end !== undefined &&
      !hypotheses.has(underWayId(best.end))
    );
  });
}

function isConclusive(cadence: CadenceHypothesis): boolean {
  return cadence.cadence === "Authentic" || cadence.cadence === "Plagal";
}

function underWayId(start: number): string {
  return `phrase-begun:${start}`;
}

/**
 * Whether the melody pauses before the event: the last note of the top voice before it lasts at least a beat until the next begins,
 * and no less than the note before it did. Undefined while the next note of the top voice has not been heard.
 */
function pausesBefore(heard: Heard, end: number): boolean | undefined {
  const tops = heard.events.map((event) => topAt(heard, event.index));
  const last = tops[end - 1];
  const next = tops.slice(end).find((each) => each?.id !== last?.id);
  if (last === undefined || next === undefined) return undefined;
  const before = tops
    .slice(0, end)
    .reverse()
    .find((each) => each !== undefined && each.id !== last.id);
  const beat = beatLengthOf(
    heard.events[end - 1]?.timeSignature ?? { beats: 4, beatType: 4 },
  );
  const lasted = next.onset - last.onset;
  return (
    lasted >= beat &&
    (before === undefined || lasted >= last.onset - before.onset)
  );
}

/** The metric weight of a downbeat, the strongest a moment can have. */
const STRONGEST = 5;

/** A phrase costs this much for each measure it falls short of or goes beyond four or eight measures (Burstein & Straus, p. 488). */
const PER_MEASURE_FROM_TYPICAL = 1.5;

/** A phrase costs this much for each level its goal falls below the downbeat (Kostka, Payne & Almén, p. 149). */
const PER_WEAKER_GOAL = 0.5;

/**
 * How far a phrase from one event to its goal at another is from typical: what it costs a path for its length and for the beat its goal falls on.
 * The number is a measure for comparing rival hypotheses, never shown to the user.
 */
export function typicalityCost(
  heard: Heard,
  start: number,
  goalStart: number,
): number {
  const measures = measuresBetween(heard, start, goalStart);
  const fromTypical = Math.min(
    ...[4, 8].map((typical) => Math.abs(measures - typical)),
  );
  const weight = heard.events[goalStart]?.metricWeight ?? STRONGEST;
  return (
    fromTypical * PER_MEASURE_FROM_TYPICAL +
    (STRONGEST - weight) * PER_WEAKER_GOAL
  );
}

/**
 * Whether the measure of melody from the event begins as the phrase did, at the same place in the measure.
 * The measure must be heard whole by the given time, so that the answer does not change afterwards.
 */
function isOpeningReturnedAt(
  heard: Heard,
  start: number,
  event: number,
  by: number,
): boolean {
  const first = heard.events[start];
  const returned = heard.events[event];
  if (first === undefined || returned === undefined) return false;
  return (
    returned.onset - returned.measureStart ===
      first.onset - first.measureStart &&
    returned.onset + returned.measureLength <= by &&
    isSameBeginning(openingAt(heard, start), openingAt(heard, event))
  );
}
