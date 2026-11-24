/**
 * What the engine does with the experts' phrases: whether it names a phrase that begins and ends where the expert's does, within a beat.
 * A phrase is a fairly self-contained idea that ends with a cadence (Kostka, Payne & Almén, p. 150); it ends where its cadence's goal chord arrives.
 * A phrase counts as named while its hypothesis is live, as the analysis screen shows it, and as most likely where its likelihood is the greatest.
 * Phrases under way, which have not reached a cadence yet, are not counted. Each level of the engine's grouping is read on its own.
 */
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  type Hypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { type PhraseLevel, unitsAt } from "./phrase-levels.ts";

export type PhraseStanding =
  | "MostLikely"
  | "Named"
  | "OtherBounds"
  | "SetAside"
  | "NeverNamed";

/**
 * An expert's phrase by where it begins, where the expert says so, and where its goal arrives, in whole notes,
 * with whether the expert gives a cadence at its end, where the expert labels cadences,
 * and whether the expert begins it on the goal of the phrase before, where the expert marks that.
 */
export type PhraseBounds = Readonly<{
  start: number | undefined;
  end: number;
  cadence?: boolean;
  elided?: boolean;
}>;

type Reading = Pick<Snapshot, "hypotheses" | "likelihoods">;

/** Each event's onset, and the length of the beat at a time, in whole notes. */
export type PhraseLook = Readonly<{
  onsets: readonly number[];
  beatAt: (onset: number) => number;
}>;

export function phraseStandingOf(
  bounds: PhraseBounds,
  reading: Reading,
  look: PhraseLook,
  level: PhraseLevel,
): PhraseStanding {
  const phrases = phrasesOf(reading, level);
  const isAt = (event: number, time: number | undefined) =>
    time === undefined || isNear(look.onsets[event], time, look);
  const same = phrases.filter(
    (each) =>
      isAt(each.hypothesis.start, bounds.start) && isAt(each.goal, bounds.end),
  );
  const live = same.filter((each) => isLive(each.hypothesis));
  if (
    live.some(
      (each) => (reading.likelihoods.get(each.hypothesis.id) ?? 0) >= 1 - 1e-6,
    )
  )
    return "MostLikely";
  if (live.length > 0) return "Named";
  const isSharing = (each: Ended) =>
    isAt(each.hypothesis.start, bounds.start) || isAt(each.goal, bounds.end);
  if (phrases.some((each) => isLive(each.hypothesis) && isSharing(each)))
    return "OtherBounds";
  return same.length > 0 ? "SetAside" : "NeverNamed";
}

/** Whether a live phrase, wherever it begins, has its goal within a beat of the expert's, since a phrase is defined by the cadence that ends it. */
export function isGoalNamed(
  bounds: PhraseBounds,
  reading: Reading,
  look: PhraseLook,
  level: PhraseLevel,
): boolean {
  return phrasesOf(reading, level).some(
    (each) =>
      isLive(each.hypothesis) &&
      isNear(look.onsets[each.goal], bounds.end, look),
  );
}

/** Where the goals arrive, in whole notes, of the live phrases whose goal is not within a beat of any of the experts' phrase ends. */
export function falsePhrasesOf(
  references: readonly PhraseBounds[],
  reading: Reading,
  look: PhraseLook,
  level: PhraseLevel,
): readonly number[] {
  return liveGoalsOf(reading, look, level).filter(
    (goal) => !references.some((each) => isNear(goal, each.end, look)),
  );
}

/** Where the goals of the live phrases of the level arrive, in whole notes, each once and in order. */
export function liveGoalsOf(
  reading: Reading,
  look: PhraseLook,
  level: PhraseLevel,
): readonly number[] {
  const goals = phrasesOf(reading, level)
    .filter((each) => isLive(each.hypothesis))
    .flatMap((each) => look.onsets[each.goal] ?? []);
  return [...new Set(goals)].sort((one, other) => one - other);
}

type Ended = Readonly<{ hypothesis: Hypothesis; goal: number }>;

/** The engine's units of the level that have reached their goal, whatever their status. */
const phrasesOf = (reading: Reading, level: PhraseLevel): readonly Ended[] =>
  unitsAt(reading, level).flatMap(({ hypothesis, goal }) =>
    goal === undefined ? [] : [{ hypothesis, goal }],
  );

/** Whether the onset is within a beat of the time. */
export const isNear = (
  onset: number | undefined,
  time: number,
  look: PhraseLook,
) => onset !== undefined && Math.abs(onset - time) <= look.beatAt(time) + 1e-6;
