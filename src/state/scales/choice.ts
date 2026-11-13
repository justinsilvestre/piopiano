/**
 * The scales and arpeggios offered for practice on a day, each with what to do with it.
 * Which items are offered, and in what order, is worked out from the attempts made before today began, so the list stays the same all day.
 * What to do with each item also takes today's attempts into account.
 */

import { sortBy } from "#core/compare.ts";
import { equals } from "#core/equals.ts";
import type { Posix, Zone } from "#core/time.ts";
import { dayKey } from "#state/calendar.ts";
import type { Attempt } from "#state/scales/attempt.ts";
import type { Item as ItemType } from "#state/scales/item.ts";
import * as Item from "#state/scales/item.ts";
import * as Played from "#state/scales/played.ts";
import * as Requirements from "#state/scales/requirements.ts";
import * as Standing from "#state/scales/standing.ts";

const mostOffered = 3;

/** Whether to learn the item from its score or to play it from memory. */
export type Action = "Learn" | "FromMemory";

/** `isNew` marks the item being introduced, and `practicedToday` whether the item has any attempt today. */
export type Offer = Readonly<{
  item: ItemType;
  action: Action;
  isNew: boolean;
  practicedToday: boolean;
}>;

/** The offers for the given scales level. */
export function forHome(
  zone: Zone,
  now: Posix,
  level: number,
  attempts: readonly Attempt[],
): Offer[] {
  return forItems(zone, now, Requirements.forLevel(level), attempts);
}

/**
 * The offers among the given items of a level: the items being worked on, least recently played first, then the next item to introduce, then the items played well, least recently played first.
 * At most three are offered.
 */
export function forItems(
  zone: Zone,
  now: Posix,
  items: readonly ItemType[],
  allAttempts: readonly Attempt[],
): Offer[] {
  const isToday = (attempt: Attempt) =>
    equals(dayKey(zone, attempt.startedAt), dayKey(zone, now));
  const earlier = allAttempts.filter((attempt) => !isToday(attempt));
  const offerOf = (isNew: boolean, item: ItemType): Offer => ({
    item,
    action: actionFor(Item.id(item), allAttempts),
    isNew,
    practicedToday: allAttempts.some(
      (attempt) => isToday(attempt) && attempt.itemId === Item.id(item),
    ),
  });
  const withStanding = (wanted: Standing.Standing) =>
    sortBy(
      (item: ItemType) => lastPlayedMillis(earlier, item),
      items.filter(
        (item) => Standing.standing(zone, Item.id(item), earlier) === wanted,
      ),
    );
  const next = Standing.nextToIntroduce(zone, items, earlier);
  return [
    ...withStanding("BeingWorkedOn").map((item) => offerOf(false, item)),
    ...(next === undefined ? [] : [offerOf(true, next)]),
    ...withStanding("PlayedWell").map((item) => offerOf(false, item)),
  ].slice(0, mostOffered);
}

/** The number of runs in a practice sitting of the item: one for an item played well, and three otherwise. */
export function runsFor(
  zone: Zone,
  itemId: string,
  attempts: readonly Attempt[],
): number {
  return Standing.standing(zone, itemId, attempts) === "PlayedWell" ? 1 : 3;
}

function actionFor(itemId: string, attempts: readonly Attempt[]): Action {
  return Played.isPlayedFromScore(itemId, attempts) ? "FromMemory" : "Learn";
}

function lastPlayedMillis(
  attempts: readonly Attempt[],
  item: ItemType,
): number {
  let latest = 0;
  let found = false;
  for (const attempt of attempts) {
    if (attempt.itemId !== Item.id(item)) continue;
    if (!found || attempt.startedAt > latest) latest = attempt.startedAt;
    found = true;
  }
  return latest;
}
