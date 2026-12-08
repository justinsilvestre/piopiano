/**
 * Scores and medals for a section's or piece's attempts.
 *
 * A score is a share from 0 to 1. Learn and Perform are scored separately.
 * A medal marks a score threshold, except Perfect, which needs a run with no mistakes at all.
 */
import { sortBy } from "#core/compare.ts";
import { last, sum } from "#core/list.ts";
import type { Attempt, Mode } from "#state/progress/attempt.ts";
import type { Hands } from "#state/score/hand.ts";

export type Medal = "Bronze" | "Silver" | "Gold" | "Perfect";

export type Score = Readonly<{
  percent: number;
  perfect: boolean;
}>;

export const goldThreshold = 0.95;

/** A Learn run scores its accuracy. A Perform run scores its accuracy times its share of notes in time, times its tempo up to full speed. */
export function ofAttempt(attempt: Attempt): Score {
  const clean = attempt.wrongNotes === 0 && attempt.accuracy >= 1;
  switch (attempt.mode) {
    case "LearnMode":
      return { percent: attempt.accuracy, perfect: clean };
    case "PerformMode":
      return {
        percent:
          attempt.accuracy *
          (attempt.timing ?? 0) *
          Math.min(1, attempt.tempoPercent / 100),
        perfect: clean && attempt.timing === 1 && attempt.tempoPercent >= 100,
      };
  }
}

/** The best score ever earned in a mode with the given hands, by a run through the whole section. */
export function best(
  mode: Mode,
  hands: Hands,
  attempts: readonly Attempt[],
): Score | undefined {
  return last(
    sortBy(
      (score) => [score.percent, perfectRank(score)],
      attempts
        .filter(
          (attempt) =>
            attempt.mode === mode &&
            attempt.hands === hands &&
            attempt.partialFrom === undefined,
        )
        .map(ofAttempt),
    ),
  );
}

/** The best Learn score with the given hands, counting Perform runs too, since performing a passage shows its notes are learned. */
export function learned(
  hands: Hands,
  attempts: readonly Attempt[],
): Score | undefined {
  const learnt = best("LearnMode", hands, attempts);
  const performed = best("PerformMode", hands, attempts);
  if (learnt !== undefined && performed !== undefined)
    return isHigher(performed, learnt) ? performed : learnt;
  return performed === undefined ? learnt : performed;
}

/** The scores worth showing with the given hands: the Perform score, and the Learn score only when it is higher, since a Perform score already vouches for the notes. */
export function shown(
  hands: Hands,
  attempts: readonly Attempt[],
): Readonly<{ learn: Score | undefined; perform: Score | undefined }> {
  const performed = best("PerformMode", hands, attempts);
  const learnt = best("LearnMode", hands, attempts);
  return {
    learn:
      learnt !== undefined &&
      (performed === undefined || isHigher(learnt, performed))
        ? learnt
        : undefined,
    perform: performed,
  };
}

/** Whether one score beats another: a higher percentage, or a perfect run beside an equal one that is not. */
export function isHigher(score: Score, other: Score): boolean {
  return (
    score.percent > other.percent ||
    (score.percent === other.percent && score.perfect && !other.perfect)
  );
}

function perfectRank(score: Score): number {
  return score.perfect ? 1 : 0;
}

export function medal(score: Score): Medal | undefined {
  if (score.perfect) return "Perfect";
  if (score.percent >= goldThreshold) return "Gold";
  if (score.percent >= 0.85) return "Silver";
  if (score.percent >= 0.7) return "Bronze";
  return undefined;
}

/** The next medal up from a score, with the score it needs. */
export function nextMedal(
  score: Score | undefined,
): readonly [Medal, number] | undefined {
  switch (score === undefined ? undefined : medal(score)) {
    case undefined:
      return ["Bronze", 0.7];
    case "Bronze":
      return ["Silver", 0.85];
    case "Silver":
      return ["Gold", goldThreshold];
    case "Gold":
      return ["Perfect", 1];
    case "Perfect":
      return undefined;
  }
}

export function medalLabel(value: Medal): string {
  switch (value) {
    case "Bronze":
      return "Bronze";
    case "Silver":
      return "Silver";
    case "Gold":
      return "Gold";
    case "Perfect":
      return "Perfect";
  }
}

/** Rounds down, so that only a perfect run shows 100%. */
export function percentLabel(percent: number): string {
  return `${Math.floor(percent * 100 + 1.0e-9)}%`;
}

export function totalDurationMs(attempts: readonly Attempt[]): number {
  return sum(attempts.map((attempt) => attempt.durationMs));
}
