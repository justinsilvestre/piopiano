/**
 * How well the user plays each scale and arpeggio from memory, worked out from recorded attempts by the same rule as sight-reading's standing, counting only the notes score.
 * Only the best attempt of each item on each local calendar day counts, so a day counts once however often the item was played.
 * Attempts played again after the score was shown and runs from the score do not count. Items are named by their ids.
 */
import { compare, sort } from "#core/compare.ts";
import { unique } from "#core/list.ts";
import type { Zone } from "#core/time.ts";
import { type Day, dayKey } from "#state/calendar.ts";
import type { Attempt, Kind } from "#state/scales/attempt.ts";
import type { Item as ItemType } from "#state/scales/item.ts";
import * as Item from "#state/scales/item.ts";

const playedWellShare = 0.9;

const recentWindow = 5;

const goodAttemptsNeeded = 3;

const mostWorkedOnAtOnce = 2;

const checkPassMark = 0.85;

export type Standing = "ComingUp" | "BeingWorkedOn" | "PlayedWell";

/**
 * An item is coming up until it has been played from memory.
 * It is played well when on at least three of the last five days it was played, including the latest one, its best attempt got 90% of its notes right.
 * Otherwise it is being worked on.
 */
export function standing(
  zone: Zone,
  itemId: string,
  attempts: readonly Attempt[],
): Standing {
  const recentNotes = bestNotesByDay(
    zone,
    countedAttempts(itemId, attempts),
  ).slice(0, recentWindow);
  if (recentNotes.length === 0) return "ComingUp";
  return isPlayedWell(recentNotes) ? "PlayedWell" : "BeingWorkedOn";
}

/** The first of the level's items, in order, that is still coming up, if fewer than two items are being worked on. */
export function nextToIntroduce(
  zone: Zone,
  items: readonly ItemType[],
  attempts: readonly Attempt[],
): ItemType | undefined {
  if (
    withStanding(zone, "BeingWorkedOn", items, attempts).length <
    mostWorkedOnAtOnce
  )
    return withStanding(zone, "ComingUp", items, attempts)[0];
  return undefined;
}

/** Whether every item of the level is played well. */
export function isCheckUnlocked(
  zone: Zone,
  items: readonly ItemType[],
  attempts: readonly Attempt[],
): boolean {
  return (
    items.length !== 0 &&
    withStanding(zone, "PlayedWell", items, attempts).length === items.length
  );
}

/**
 * Whether a level check's attempts pass, and the sorted ids of the items that fell short.
 * It passes at 85% notes and 85% timing on average.
 * Attempts without a timing score are left out of the average timing.
 * An item falls short when the average notes score of its own attempts is below 85%.
 */
export function checkVerdict(
  attempts: readonly Attempt[],
): Readonly<{ passed: boolean; fellShort: readonly string[] }> {
  return {
    passed:
      attempts.length !== 0 &&
      mean(attempts.map((attempt) => attempt.notes)) >= checkPassMark &&
      mean(
        attempts.flatMap((attempt) =>
          attempt.timing === undefined ? [] : [attempt.timing],
        ),
      ) >= checkPassMark,
    fellShort: sort(
      unique(attempts.map((attempt) => attempt.itemId)).filter(
        (itemId) => mean(notesOf(itemId, attempts)) < checkPassMark,
      ),
    ),
  };
}

function withStanding(
  zone: Zone,
  wanted: Standing,
  items: readonly ItemType[],
  attempts: readonly Attempt[],
): ItemType[] {
  return items.filter(
    (item) => standing(zone, Item.id(item), attempts) === wanted,
  );
}

/**
 * The attempts of the item that count.
 * This is the one place that decides which kinds of attempt count.
 */
function countedAttempts(
  itemId: string,
  attempts: readonly Attempt[],
): Attempt[] {
  return attempts.filter(
    (attempt) => attempt.itemId === itemId && isCounted(attempt),
  );
}

function isCounted(attempt: Attempt): boolean {
  return isCountedKind(attempt.kind);
}

/** Whether attempts of a kind count toward an item's standing. Playing an item again or from its score does not. */
export function isCountedKind(kind: Kind): boolean {
  switch (kind) {
    case "Daily":
      return true;
    case "LevelCheck":
      return true;
    case "Practice":
      return true;
    case "Again":
      return false;
    case "FromScore":
      return false;
  }
}

/** The best notes score of each local day with attempts, most recent day first. */
function bestNotesByDay(zone: Zone, attempts: readonly Attempt[]): number[] {
  const best = new Map<string, { day: Day; notes: number }>();
  for (const attempt of attempts) {
    const day = dayKey(zone, attempt.startedAt);
    const key = day.join(",");
    const notes = Math.max(attempt.notes, best.get(key)?.notes ?? 0);
    best.set(key, { day, notes });
  }
  return [...best.values()]
    .sort((a, b) => compare(a.day, b.day))
    .map(({ notes }) => notes)
    .reverse();
}

/** Takes the notes scores of the recent days, most recent first. */
function isPlayedWell(recentNotes: readonly number[]): boolean {
  return (
    recentNotes.slice(0, 1).every((notes) => notes >= playedWellShare) &&
    recentNotes.filter((notes) => notes >= playedWellShare).length >=
      goodAttemptsNeeded
  );
}

function notesOf(itemId: string, attempts: readonly Attempt[]): number[] {
  return attempts
    .filter((attempt) => attempt.itemId === itemId)
    .map((attempt) => attempt.notes);
}

function mean(values: readonly number[]): number {
  let total = 0;
  for (const value of values) total += value;
  return total / Math.max(1, values.length);
}
