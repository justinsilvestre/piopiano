/**
 * A piece's row in the library, with its full details: title, composer, where it comes from, genre and period, grade, scores, practice time, and when it was last practiced or opened.
 * On wide screens the details sit in columns that line up from row to row; on phones, practice time, date, and the other details move to a second line.
 */
import type { Posix, Zone } from "#core/time.ts";
import * as Collection from "#state/library/collection.ts";
import * as Genre from "#state/library/genre.ts";
import * as Period from "#state/library/period.ts";
import * as Piece from "#state/library/piece.ts";
import type { Sort } from "#state/library/sort.ts";
import type { PieceProgress } from "#state/progress/pieceProgress.ts";
import type { Session } from "#state/session.ts";
import type { PieceGrade } from "#state/sightReading/pieceGrade.ts";
import * as Format from "#state/ui/format.ts";

/**
 * What the rows look up, built once for each view. `membership` gives the collection of each built-in piece.
 * `showsDateAdded` is set when the list is sorted by date added, so that the rows of the user's own pieces give that date.
 */
export type Context = Readonly<{
  grades: ReadonlyMap<string, PieceGrade>;
  progress: ReadonlyMap<string, PieceProgress>;
  membership: ReadonlyMap<string, Collection.Collection>;
  zone: Zone;
  now: Posix;
  showsDateAdded: boolean;
}>;

/** The context of a view whose list is in the given sort, if it has one. */
export function context(
  session: Session,
  grades: ReadonlyMap<string, PieceGrade>,
  progress: ReadonlyMap<string, PieceProgress>,
  sort: Sort | undefined,
): Context {
  return {
    grades,
    progress,
    membership: Collection.membership(session.collections),
    zone: session.zone,
    now: session.now,
    showsDateAdded: sort === "DateAdded",
  };
}

/** The composer, and the arranger after "arr.". */
export function people(piece: Piece.Piece): string {
  return [piece.composer, arranger(piece.arranger)]
    .filter((part) => part !== "")
    .join(", ");
}

function arranger(name: string): string {
  return name === "" ? "" : `arr. ${name}`;
}

/** Where the piece comes from, if it is to be named, and the title of its collection for a built-in piece. */
export function place(
  membership: ReadonlyMap<string, Collection.Collection>,
  withCollection: boolean,
  piece: Piece.Piece,
): string | undefined {
  if (!withCollection) return undefined;
  if (Piece.isBuiltIn(piece)) return membership.get(piece.id)?.title;
  return "Added by you";
}

/**
 * Where the piece comes from, if it is to be named, then its genre and period, as in "Album for the Young · Classical · Romantic". A period named like the genre is given once.
 */
export function details(from: string | undefined, piece: Piece.Piece): string {
  const genre =
    piece.genre === undefined ? undefined : Genre.label(piece.genre);
  const periodLabel =
    piece.period === undefined ? undefined : Period.label(piece.period);
  const period = periodLabel === genre ? undefined : periodLabel;
  return [from, genre, period].filter((part) => part !== undefined).join(" · ");
}

/** The practice time, if the piece was practiced, and the day that matters most for the list. */
export function whenParts(
  found: Context,
  progress: PieceProgress | undefined,
  piece: Piece.Piece,
): readonly string[] {
  const time =
    progress === undefined ? [] : [Format.practiceTime(progress.practiceMs)];
  return [...time, ...dayPart(found, progress, piece)];
}

/**
 * The day the piece was added, in a list sorted by date added.
 * Otherwise the day of the last practice, or else the day the piece was last opened, or else the day it was added, if it was.
 */
function dayPart(
  found: Context,
  progress: PieceProgress | undefined,
  piece: Piece.Piece,
): readonly string[] {
  const day = (time: Posix) => Format.shortDay(found.zone, found.now, time);
  const added =
    piece.addedAt === 0 ? [] : [`Added ${lowerRelative(day(piece.addedAt))}`];
  if (found.showsDateAdded && added.length > 0) return added;
  if (progress !== undefined) return [day(progress.lastPracticedAt)];
  if (Piece.wasOpened(piece))
    return [`Opened ${lowerRelative(day(piece.lastOpenedAt))}`];
  return added;
}

function lowerRelative(day: string): string {
  return day === "Today" || day === "Yesterday" ? day.toLowerCase() : day;
}
