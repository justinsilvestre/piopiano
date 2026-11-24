/** Which group of rival chord readings is open on the chords row, and whether it lists all its readings. */
import type { Bar, GroupShown } from "#state/page/harmonicAnalysis/timeline.ts";

export type OpenChordGroup = Readonly<{
  /** The readings the group held when it was opened. Choosing one of them changes which readings the group holds, and the group stays open. */
  readingIds: readonly string[];
  showsAll: boolean;
}>;

/** How many readings an open group lists before it is asked to list them all. */
export const READINGS_LISTED_FIRST = 3;

/** Whether the group holding the given readings is the one open. */
export function isOpen(
  open: OpenChordGroup | undefined,
  readingIds: readonly string[],
): boolean {
  return open?.readingIds.some((id) => readingIds.includes(id)) ?? false;
}

/** The group open once the group holding the given readings is opened or closed. */
export function toggledGroup(
  open: OpenChordGroup | undefined,
  readingIds: readonly string[],
): OpenChordGroup | undefined {
  return isOpen(open, readingIds) ? undefined : { readingIds, showsAll: false };
}

/** The bar of the open group among the given bars, with the readings it lists, if the open group is among them. */
export function openGroupIn(
  bars: readonly Bar[],
  open: OpenChordGroup | undefined,
):
  | Readonly<{ bar: Bar; listed: GroupShown["readings"]; hidden: number }>
  | undefined {
  for (const bar of bars) {
    const readings = bar.group?.readings ?? [];
    if (readings.length === 0 || !isOpen(open, idsOf(readings))) continue;
    const listed =
      open?.showsAll === true
        ? readings
        : readings.slice(0, READINGS_LISTED_FIRST);
    return { bar, listed, hidden: readings.length - listed.length };
  }
  return undefined;
}

/** The ids of a group's readings. */
export function idsOf(readings: GroupShown["readings"]): readonly string[] {
  return readings.map(({ belief }) => belief.hypothesis.id);
}
