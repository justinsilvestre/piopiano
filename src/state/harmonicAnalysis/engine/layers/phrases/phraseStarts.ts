/**
 * Where phrases may begin, and which of those places a phrase under way is heard from.
 * A phrase opens at the start of the passage or where a phrase found before it ends. Every phrase from the start of the passage
 * spans at least as many measures as one to the same goal from later, so each place a phrase may begin is where a phrase from the start ends:
 * where the last goal chord of the cadences at a goal ends, for a goal at least the assumed fewest measures from the start.
 * Both books define a phrase by its cadence, so whether the phrase before was heard as likely does not decide where the next may begin
 * (Kostka, Payne & Almén, p. 150; Burstein & Straus, p. 112).
 * A phrase may also begin on such a goal chord itself, overlapping the phrase before, where the goal arrives at a measure's downbeat or within the beat after it.
 * Rothstein calls this overlap very common: the last chord of one phrase is also the first of the next (Phrase Rhythm in Tonal Music, p. 44),
 * most likely where the first phrase ends at or just after a hypermetrical downbeat (p. 48).
 * Caplin's elided cadence likewise both ends one unit and begins the next (Cadence, glossary, p. 586).
 * The analysis does not hear hypermeter, so it takes a measure's downbeat for the hypermetrical one, which is a choice of its own.
 * So where a goal tonic arriving on a downbeat goes on, the next phrase may begin as it arrives or once it ends; arriving later in the measure, only once it ends.
 */

import type {
  CadenceHypothesis,
  GroupingHypothesis,
  Hypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { GroupingLevel } from "#state/harmonicAnalysis/engine/layers/phrases/groupingLevels.ts";
import { isLongEnoughForPhrase } from "#state/harmonicAnalysis/engine/layers/phrases/phraseLength.ts";
import type { Heard } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { beatLengthOf } from "#state/harmonicAnalysis/engine/observations/metricWeight.ts";
import { dependentsOf } from "#state/harmonicAnalysis/engine/revision.ts";

/** The cadences by the event their goal chord begins at. */
export type Goals = ReadonlyMap<number, readonly CadenceHypothesis[]>;

/** The events phrases may begin at, in order. */
export function phraseStarts(heard: Heard, goals: Goals): readonly number[] {
  const starts = new Set([0]);
  for (const [goalStart, ending] of goals) {
    const end = endOf(ending);
    if (
      goalStart > 0 &&
      end !== undefined &&
      isLongEnoughForPhrase(heard, 0, goalStart)
    )
      starts.add(end);
  }
  return [...starts].sort((a, b) => a - b);
}

/**
 * The goal chords a phrase may begin on, overlapping the phrase before, by the event each begins at, with the event it ends at:
 * a path passes from the phrase before to the overlapping one where that phrase ends, so that the two follow one another as other phrases do.
 */
export function overlapStarts(
  heard: Heard,
  goals: Goals,
): ReadonlyMap<number, number> {
  const found = new Map<number, number>();
  for (const [goalStart, ending] of goals) {
    const end = endOf(ending);
    if (
      goalStart > 0 &&
      end !== undefined &&
      isLongEnoughForPhrase(heard, 0, goalStart) &&
      isOverlapAllowedAt(heard, goalStart)
    )
      found.set(goalStart, end);
  }
  return found;
}

/** Whether the next phrase may begin on a goal chord beginning at the event: whether it begins at a measure's downbeat or within the beat after it. */
export function isOverlapAllowedAt(heard: Heard, goalStart: number): boolean {
  const goal = heard.events[goalStart];
  return (
    goal !== undefined &&
    goal.onset - goal.measureStart < beatLengthOf(goal.timeSignature)
  );
}

/** Where a phrase to the goal of the cadences ends: where the last of their goal chords ends, once all have ended. */
export function endOf(
  ending: readonly CadenceHypothesis[],
): number | undefined {
  return ending.some((each) => each.goalEnd === undefined)
    ? undefined
    : Math.max(...ending.map((each) => each.goalEnd ?? 0));
}

/**
 * The places units of the level may begin at that a unit to a goal no longer worked out is followed from, with its place in the order units are found:
 * a unit on the best path at the event before, or one not unlikely, ending there. Those units have settled, so how each stood is kept by goal.
 */
export function endsFollowedBeyond(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  bestBefore: ReadonlySet<string>,
  order: Readonly<{
    level: GroupingLevel;
    starts: readonly number[];
    goals: Goals;
    isWorked: (ending: readonly CadenceHypothesis[]) => boolean;
  }>,
): ReadonlyMap<number, number> {
  const { level, starts, goals, isWorked } = order;
  const startIndex = new Map(starts.map((start, index) => [start, index]));
  const onBest = startsOnBest(level, hypotheses, bestBefore);
  const followed = new Map<number, number>();
  [...goals].forEach(([goalStart, ending], goalIndex) => {
    const end = endOf(ending);
    if (end === undefined || isWorked(ending)) return;
    for (const start of [
      ...startsNotUnlikely(level, hypotheses, ending),
      ...(onBest.get(goalStart) ?? []),
    ]) {
      const index = startIndex.get(start);
      if (
        index === undefined ||
        start >= goalStart ||
        !isLongEnoughForPhrase(heard, start, goalStart)
      )
        continue;
      const rank = index * goals.size + goalIndex;
      followed.set(end, Math.min(rank, followed.get(end) ?? rank));
    }
  });
  return followed;
}

/** The starts of the units of the level on the best path, by goal. */
function startsOnBest(
  level: GroupingLevel,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  bestBefore: ReadonlySet<string>,
): ReadonlyMap<number, readonly number[]> {
  const found = new Map<number, number[]>();
  for (const id of bestBefore) {
    const each = hypotheses.get(id);
    if (isClosedUnitOf(level, each))
      found.set(each.goal, [...(found.get(each.goal) ?? []), each.start]);
  }
  return found;
}

type KeptStarts = WeakMap<
  CadenceHypothesis,
  Readonly<{ cadences: number; starts: readonly number[] }>
>;

const keptByLevel = new Map<GroupingLevel["kind"], KeptStarts>();

/** Where the units of the level ending with the cadences that are not unlikely begin. The cadences have settled, so the answer is kept for them. */
function startsNotUnlikely(
  level: GroupingLevel,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  ending: readonly CadenceHypothesis[],
): readonly number[] {
  const [first] = ending;
  if (first === undefined) return [];
  const keptByCadence: KeptStarts =
    keptByLevel.get(level.kind) ?? new WeakMap();
  keptByLevel.set(level.kind, keptByCadence);
  const known = keptByCadence.get(first);
  if (known !== undefined && known.cadences === ending.length)
    return known.starts;
  const starts = [
    ...new Set(
      ending.flatMap((cadence) =>
        dependentsOf(hypotheses, cadence.id).flatMap((id) => {
          const each = hypotheses.get(id);
          return isClosedUnitOf(level, each) &&
            each.goal === cadence.goalStart &&
            each.status !== "Unlikely"
            ? [each.start]
            : [];
        }),
      ),
    ),
  ];
  keptByCadence.set(first, { cadences: ending.length, starts });
  return starts;
}

/** Whether the hypothesis is a unit of the level heard to its cadence. */
export function isClosedUnitOf(
  level: GroupingLevel,
  hypothesis: Hypothesis | undefined,
): hypothesis is GroupingHypothesis {
  return hypothesis?.kind === level.kind && hypothesis.pattern === level.closed;
}
