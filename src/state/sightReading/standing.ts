/**
 * How well the user reads each pattern, and the daily progress, worked out from recorded attempts.
 * Only sight-read attempts count: repeats and stretch exercises are ignored.
 * Placement attempts count towards how well each pattern is read, but not towards the daily goal or the streak.
 * Patterns are named by their ids; the caller knows the catalog.
 */

import { sort, sortBy } from "#core/compare.ts";
import { equals } from "#core/equals.ts";
import { filterMap, sum } from "#core/list.ts";
import type { Posix, Zone } from "#core/time.ts";
import { dayKey } from "#state/calendar.ts";
import type { Exercise } from "#state/sightReading/exercise.ts";
import type {
  ExerciseAttempt,
  PatternResult,
} from "#state/sightReading/exerciseAttempt.ts";

const readWellShare = 0.9;

const recentWindow = 5;

const goodSharesNeeded = 3;

const timesMetBeforeWorkedOn = 2;

const mostWorkedOnAtOnce = 2;

const levelCheckPassMark = 0.85;

export type Standing = "ComingUp" | "BeingWorkedOn" | "ReadWell";

/**
 * A pattern is coming up until it has been met in two counted attempts.
 * It is read well when at least three of the last five attempts containing it, including the most recent one, got 90% of its notes right.
 */
export function standing(
  patternId: string,
  exercises: readonly Exercise[],
  attempts: readonly ExerciseAttempt[],
): Standing {
  const outcomes = sharesOf(patternId, countedAttempts(exercises, attempts));
  if (outcomes.length < timesMetBeforeWorkedOn) return "ComingUp";
  if (
    isReadWell(outcomes.slice(0, recentWindow).map((outcome) => outcome.share))
  )
    return "ReadWell";
  return "BeingWorkedOn";
}

export function standings(
  patternIds: readonly string[],
  exercises: readonly Exercise[],
  attempts: readonly ExerciseAttempt[],
): readonly (readonly [string, Standing])[] {
  return patternIds.map(
    (patternId) =>
      [patternId, standing(patternId, exercises, attempts)] as const,
  );
}

/**
 * Picks the first of the level's patterns, in the given order, that is still coming up, but only while fewer than two are being worked on.
 */
export function nextToIntroduce(
  levelPatternIds: readonly string[],
  exercises: readonly Exercise[],
  attempts: readonly ExerciseAttempt[],
): string | undefined {
  const levelStandings = standings(levelPatternIds, exercises, attempts);
  const withStanding = (wanted: Standing) =>
    levelStandings.filter(([, each]) => each === wanted);
  if (withStanding("BeingWorkedOn").length < mostWorkedOnAtOnce)
    return withStanding("ComingUp")[0]?.[0];
  return undefined;
}

/**
 * The level check unlocks once every one of the level's patterns is read well.
 */
export function isLevelCheckUnlocked(
  levelPatternIds: readonly string[],
  exercises: readonly Exercise[],
  attempts: readonly ExerciseAttempt[],
): boolean {
  return (
    levelPatternIds.length > 0 &&
    levelPatternIds.every(
      (patternId) => standing(patternId, exercises, attempts) === "ReadWell",
    )
  );
}

/**
 * Judges the attempts of one level check. It passes at 85% notes and 85% timing on average.
 * Attempts without a timing score are left out of the mean timing; with no timing score at all, the check fails.
 * `fellShort` lists, sorted, the patterns whose notes were less than 85% right across the attempts.
 */
export function levelCheckVerdict(
  attempts: readonly ExerciseAttempt[],
): Readonly<{
  passed: boolean;
  fellShort: readonly string[];
}> {
  return {
    passed:
      attempts.length > 0 &&
      mean(attempts.map((attempt) => attempt.notes)) >= levelCheckPassMark &&
      mean(filterMap((attempt) => attempt.timing, attempts)) >=
        levelCheckPassMark,
    fellShort: sort(
      unique(
        attempts.flatMap((attempt) =>
          attempt.patternResults.map((result) => result.patternId),
        ),
      ).filter(
        (patternId) => summedShare(patternId, attempts) < levelCheckPassMark,
      ),
    ),
  };
}

/**
 * Pairs each attempt that counts towards standing with its exercise, most recent first.
 * Attempts whose exercise is not given are left out.
 */
export function countedAttempts(
  exercises: readonly Exercise[],
  attempts: readonly ExerciseAttempt[],
): readonly (readonly [Exercise, ExerciseAttempt])[] {
  const pairs = filterMap((attempt) => {
    const exercise = findExercise(attempt.exerciseId, exercises);
    return exercise === undefined ? undefined : ([exercise, attempt] as const);
  }, attempts.filter(isCounted));
  return sortBy(([, attempt]) => -attempt.startedAt, pairs);
}

/**
 * The attempts started on the local day of the given time that count towards the daily goal.
 */
export function doneToday(
  zone: Zone,
  now: Posix,
  attempts: readonly ExerciseAttempt[],
): readonly ExerciseAttempt[] {
  return attempts.filter(
    (attempt) =>
      countsForDailyGoal(attempt) &&
      equals(dayKey(zone, attempt.startedAt), dayKey(zone, now)),
  );
}

/**
 * The last `n` counted attempts containing the pattern, most recent first, each with the share of the pattern's notes played correctly.
 */
export function recentOutcomes(
  patternId: string,
  n: number,
  exercises: readonly Exercise[],
  attempts: readonly ExerciseAttempt[],
): readonly Readonly<{ attempt: ExerciseAttempt; share: number }>[] {
  return sharesOf(patternId, countedAttempts(exercises, attempts)).slice(
    0,
    Math.max(0, n),
  );
}

function isReadWell(recentShares: readonly number[]): boolean {
  const latest = recentShares[0];
  if (latest === undefined) return false;
  return (
    latest >= readWellShare &&
    recentShares.filter((share) => share >= readWellShare).length >=
      goodSharesNeeded
  );
}

function sharesOf(
  patternId: string,
  pairs: readonly (readonly [Exercise, ExerciseAttempt])[],
): Readonly<{ attempt: ExerciseAttempt; share: number }>[] {
  return filterMap(([, attempt]) => {
    const share = patternShare(patternId, attempt);
    return share === undefined ? undefined : { attempt, share };
  }, pairs);
}

function patternShare(
  patternId: string,
  attempt: ExerciseAttempt,
): number | undefined {
  const result = attempt.patternResults.find(
    (each) => each.patternId === patternId && each.total > 0,
  );
  return result === undefined ? undefined : shareOf(result);
}

function summedShare(
  patternId: string,
  attempts: readonly ExerciseAttempt[],
): number {
  const results = attempts
    .flatMap((attempt) => attempt.patternResults)
    .filter((result) => result.patternId === patternId);
  const total = sum(results.map((result) => result.total));
  if (total === 0) return 1;
  const signed = results.flatMap((result) =>
    result.signatureNotes === undefined ? [] : [result.signatureNotes],
  );
  return shareOf({
    patternId,
    correct: sum(results.map((result) => result.correct)),
    total,
    signatureNotes:
      signed.length === 0
        ? undefined
        : {
            correct: sum(signed.map((count) => count.correct)),
            total: sum(signed.map((count) => count.total)),
          },
  });
}

/**
 * The share of a pattern's notes played correctly. For a key, the notes its signature alters count for half the share and its other notes for the other half,
 * unless either group is empty.
 */
function shareOf(result: PatternResult): number {
  const signature = result.signatureNotes;
  const others = result.total - (signature?.total ?? 0);
  if (signature === undefined || signature.total === 0 || others === 0)
    return result.correct / result.total;
  const othersCorrect = result.correct - signature.correct;
  return (signature.correct / signature.total + othersCorrect / others) / 2;
}

function isCounted(attempt: ExerciseAttempt): boolean {
  return ["Daily", "Extra", "Placement", "LevelCheck"].includes(attempt.kind);
}

/**
 * Whether the attempt counts towards the daily goal. Daily, extra, and stretch exercises and level checks do; placement exercises and repeats do not.
 */
export function countsForDailyGoal(attempt: ExerciseAttempt): boolean {
  return ["Daily", "Extra", "Stretch", "LevelCheck"].includes(attempt.kind);
}

function findExercise(
  exerciseId: string,
  exercises: readonly Exercise[],
): Exercise | undefined {
  return exercises.find((exercise) => exercise.id === exerciseId);
}

function mean(values: readonly number[]): number {
  return sum(values) / Math.max(1, values.length);
}

function unique(values: readonly string[]): string[] {
  const kept: string[] = [];
  for (let index = values.length - 1; index >= 0; index--) {
    const value = values[index] as string;
    if (!kept.includes(value)) kept.push(value);
  }
  return kept.reverse();
}
