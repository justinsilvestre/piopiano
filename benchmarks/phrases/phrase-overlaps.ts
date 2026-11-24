/**
 * What the engine does where an expert begins a phrase on the goal of the phrase before, as DCML's `}{` marks it:
 * the two phrases overlap on that chord (Lerdahl & Jackendoff's grouping overlap, as Temperley, *Cognition*, p. 62, restates it).
 */
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { PHRASE_LEVELS, type PhraseUnit, unitsAt } from "./phrase-levels.ts";
import { isNear, type PhraseLook } from "./phrase-standing.ts";

/**
 * At an elided start: whether a live phrase of any level begins within a beat of it, at the time (a measure after it) and in hindsight,
 * and whether in hindsight none does but one begins where a live phrase whose goal is the goal of the phrase before ends, after that goal.
 */
export type Overlap = Readonly<{
  startAtTheTime: boolean;
  startInHindsight: boolean;
  afterGoalInHindsight: boolean;
}>;

type Reading = Pick<Snapshot, "hypotheses" | "likelihoods">;

export function overlapOf(
  bounds: Readonly<{ start: number; goalBefore: number }>,
  readings: Readonly<{ soon: Reading | undefined; last: Reading | undefined }>,
  look: PhraseLook,
): Overlap {
  const startsIn = (reading: Reading | undefined) =>
    liveUnitsOf(reading).some((each) =>
      isNear(look.onsets[each.hypothesis.start], bounds.start, look),
    );
  const startInHindsight = startsIn(readings.last);
  return {
    startAtTheTime: startsIn(readings.soon),
    startInHindsight,
    afterGoalInHindsight:
      !startInHindsight && isBegunAfter(bounds.goalBefore, readings.last, look),
  };
}

function isBegunAfter(
  goal: number,
  reading: Reading | undefined,
  look: PhraseLook,
): boolean {
  const units = liveUnitsOf(reading);
  const ends = units.flatMap((each) =>
    each.goal !== undefined &&
    each.hypothesis.end !== undefined &&
    isNear(look.onsets[each.goal], goal, look)
      ? [each.hypothesis.end]
      : [],
  );
  return units.some((each) => ends.includes(each.hypothesis.start));
}

const liveUnitsOf = (reading: Reading | undefined): readonly PhraseUnit[] =>
  reading === undefined
    ? []
    : PHRASE_LEVELS.flatMap((level) => unitsAt(reading, level)).filter((each) =>
        isLive(each.hypothesis),
      );
