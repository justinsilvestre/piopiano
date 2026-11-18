/**
 * Where phrases may begin, and which of those places a phrase under way is heard from.
 * A phrase opens at the start of the passage or where a phrase found before it ends. Every phrase from the start of the passage
 * spans at least as many measures as one to the same goal from later, so each place a phrase may begin is where a phrase from the start ends:
 * where the last goal chord of the cadences at a goal ends, for a goal at least the assumed fewest measures from the start.
 * Both books define a phrase by its cadence, so whether the phrase before was heard as likely does not decide where the next may begin
 * (Kostka, Payne & Almén, p. 150; Burstein & Straus, p. 112).
 */
import type {
  CadenceHypothesis,
  Hypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isLongEnoughForPhrase } from "#state/harmonicAnalysis/engine/phraseLength.ts";
import { dependentsOf } from "#state/harmonicAnalysis/engine/revision.ts";
import type { Heard } from "#state/harmonicAnalysis/observations/heard.ts";
import { phrase } from "#state/harmonicAnalysis/patterns/cadence.ts";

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

/** Where a phrase to the goal of the cadences ends: where the last of their goal chords ends, once all have ended. */
export function endOf(
  ending: readonly CadenceHypothesis[],
): number | undefined {
  return ending.some((each) => each.goalEnd === undefined)
    ? undefined
    : Math.max(...ending.map((each) => each.goalEnd ?? 0));
}

/**
 * The places phrases may begin at that a phrase to a goal no longer worked out is followed from, with its place in the order phrases are found:
 * a phrase on the best path at the event before, or one not unlikely, ending there. Those phrases have settled, so how each stood is kept by goal.
 */
export function endsFollowedBeyond(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  bestBefore: ReadonlySet<string>,
  order: Readonly<{
    starts: readonly number[];
    goals: Goals;
    isWorked: (ending: readonly CadenceHypothesis[]) => boolean;
  }>,
): ReadonlyMap<number, number> {
  const { starts, goals, isWorked } = order;
  const startIndex = new Map(starts.map((start, index) => [start, index]));
  const onBest = startsOnBest(hypotheses, bestBefore);
  const followed = new Map<number, number>();
  [...goals].forEach(([goalStart, ending], goalIndex) => {
    const end = endOf(ending);
    if (end === undefined || isWorked(ending)) return;
    for (const start of [
      ...startsNotUnlikely(hypotheses, ending),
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

/** The starts of the phrases on the best path, by goal. */
function startsOnBest(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  bestBefore: ReadonlySet<string>,
): ReadonlyMap<number, readonly number[]> {
  const found = new Map<number, number[]>();
  for (const id of bestBefore) {
    const each = hypotheses.get(id);
    if (each?.kind === "Phrase" && each.pattern === phrase)
      found.set(each.goal, [...(found.get(each.goal) ?? []), each.start]);
  }
  return found;
}

const keptByCadence = new WeakMap<
  CadenceHypothesis,
  Readonly<{ cadences: number; starts: readonly number[] }>
>();

/** Where the phrases ending with the cadences that are not unlikely begin. The cadences have settled, so the answer is kept for them. */
function startsNotUnlikely(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  ending: readonly CadenceHypothesis[],
): readonly number[] {
  const [first] = ending;
  if (first === undefined) return [];
  const known = keptByCadence.get(first);
  if (known !== undefined && known.cadences === ending.length)
    return known.starts;
  const starts = [
    ...new Set(
      ending.flatMap((cadence) =>
        dependentsOf(hypotheses, cadence.id).flatMap((id) => {
          const each = hypotheses.get(id);
          return each?.kind === "Phrase" &&
            each.pattern === phrase &&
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
