/** A piece's row in Home's list: title, composer, and grade on the left, the scores beside them, and a date and the practice time at the end. */
import type { Posix, Zone } from "#core/time.ts";
import * as Calendar from "#state/calendar.ts";
import type { HomeList } from "#state/library/homeList.ts";
import * as Piece from "#state/library/piece.ts";
import type * as PieceRow from "#state/page/libraryPieceRow.ts";
import * as Format from "#state/ui/format.ts";

/** When the piece was last practiced, last opened, or reached its best score, depending on the list, or when it was added if it was never opened. */
export function dateLine(
  found: PieceRow.Context,
  list: HomeList,
  piece: Piece.Piece,
): string {
  const progress = found.progress.get(piece.id);
  const day = (time: Posix) => relativeDay(found.zone, found.now, time);
  if (list === "RecentlyPracticed" && progress !== undefined)
    return day(progress.lastPracticedAt);
  if (list === "BestScores" && progress !== undefined)
    return progress.best === undefined ? "" : day(progress.best.reachedAt);
  return Piece.wasOpened(piece)
    ? `Opened ${lowerRelative(day(piece.lastOpenedAt))}`
    : `Added ${lowerRelative(day(piece.addedAt))}`;
}

/** The day of a moment as seen from now: "Today", "Yesterday", "3 days ago" within the last week, and a date such as "Nov 3" before that. */
export function relativeDay(zone: Zone, now: Posix, time: Posix): string {
  const daysAgo =
    Calendar.dayNumber(Calendar.dayKey(zone, now)) -
    Calendar.dayNumber(Calendar.dayKey(zone, time));
  return daysAgo >= 2 && daysAgo < 7
    ? `${daysAgo} days ago`
    : Format.shortDay(zone, now, time);
}

function lowerRelative(day: string): string {
  return day === "Today" || day === "Yesterday" || day.endsWith("days ago")
    ? day.toLowerCase()
    : day;
}
