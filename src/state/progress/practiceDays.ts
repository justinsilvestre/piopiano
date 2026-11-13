/**
 * The local days on which the user practiced, for the practice calendar and the streak.
 * There are two kinds of practice: sight-reading, which counts on a day only when that day's daily goal was met, and playing, which is any piece or scale attempt.
 * A day in a set is written as the text `year,month,day`, which `dayId` gives.
 */

import { toList } from "#core/set.ts";
import type { Zone } from "#core/time.ts";
import { type Day, dayKey, dayNumber } from "#state/calendar.ts";
import type * as PieceAttempt from "#state/progress/attempt.ts";
import type * as ScaleAttempt from "#state/scales/attempt.ts";
import type { ExerciseAttempt } from "#state/sightReading/exerciseAttempt.ts";
import { countsForDailyGoal } from "#state/sightReading/standing.ts";

export type PracticeDays = Readonly<{
  sightReading: ReadonlySet<string>;
  playing: ReadonlySet<string>;
}>;

/** The text that stands for a day inside a set of days. */
export function dayId(day: Day): string {
  return day.join(",");
}

function dayOfId(id: string): Day {
  const [year, month, day] = id.split(",").map(Number);
  return [year as number, month as number, day as number];
}

/** The days on which the daily goal of sight-reading attempts was met. */
export function sightReadingDays(
  zone: Zone,
  dailyGoal: number,
  attempts: readonly ExerciseAttempt[],
): Set<string> {
  const counts = new Map<string, number>();
  for (const attempt of attempts.filter(countsForDailyGoal)) {
    const id = dayId(dayKey(zone, attempt.startedAt));
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return new Set(
    [...counts]
      .filter(([, count]) => count >= Math.max(1, dailyGoal))
      .map(([id]) => id),
  );
}

export function playingDays(
  zone: Zone,
  pieceAttempts: readonly PieceAttempt.Attempt[],
  scaleAttempts: readonly ScaleAttempt.Attempt[],
): Set<string> {
  return new Set(
    [...pieceAttempts, ...scaleAttempts].map((attempt) =>
      dayId(dayKey(zone, attempt.startedAt)),
    ),
  );
}

export function kindsOn(
  day: Day,
  practiceDays: PracticeDays,
): Readonly<{ sightReading: boolean; playing: boolean }> {
  return {
    sightReading: practiceDays.sightReading.has(dayId(day)),
    playing: practiceDays.playing.has(dayId(day)),
  };
}

export function hasAny(practiceDays: PracticeDays): boolean {
  return !(
    practiceDays.sightReading.size === 0 && practiceDays.playing.size === 0
  );
}

/** Counts days with either kind of practice. `current` is the run of consecutive days ending today, or yesterday when today has no practice yet; `best` is the longest run ever. */
export function streak(
  today: Day,
  practiceDays: PracticeDays,
): Readonly<{ current: number; best: number; practicedToday: boolean }> {
  const dayNumbers = new Set(
    [...practiceDays.sightReading, ...practiceDays.playing].map((id) =>
      dayNumber(dayOfId(id)),
    ),
  );
  const todayNumber = dayNumber(today);
  const practicedToday = dayNumbers.has(todayNumber);
  return {
    current: runEndingOn(
      practicedToday ? todayNumber : todayNumber - 1,
      dayNumbers,
    ),
    best: longestRun(toList(dayNumbers)),
    practicedToday,
  };
}

function runEndingOn(lastDay: number, dayNumbers: ReadonlySet<number>): number {
  let run = 0;
  while (dayNumbers.has(lastDay - run)) run++;
  return run;
}

/** The length of the longest run of consecutive numbers in an ascending list without repeats. */
function longestRun(ascending: readonly number[]): number {
  let previous: number | undefined;
  let run = 0;
  let longest = 0;
  for (const number of ascending) {
    run = previous === number - 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = number;
  }
  return longest;
}
