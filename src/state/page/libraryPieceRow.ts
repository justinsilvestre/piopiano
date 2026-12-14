/**
 * A piece's row in the library, with its full details: title, composer, where it comes from, genre and period, grade, scores, practice time, and when it was last practiced or opened.
 * On wide screens the details sit in columns that line up from row to row; on phones, practice time, date, and the other details move to a second line.
 */
import type { Posix, Zone } from "#core/time.ts";
import * as Collection from "#state/library/collection.ts";
import * as Genre from "#state/library/genre.ts";
import * as Period from "#state/library/period.ts";
import * as Piece from "#state/library/piece.ts";
import type { PieceProgress } from "#state/progress/pieceProgress.ts";
import type { Session } from "#state/session.ts";
import type { PieceGrade } from "#state/sightReading/pieceGrade.ts";
import * as Format from "#state/ui/format.ts";

/** What the rows look up, built once for each view. `membership` gives the collection of each built-in piece. */
export type Context = Readonly<{
  grades: ReadonlyMap<string, PieceGrade>;
  progress: ReadonlyMap<string, PieceProgress>;
  membership: ReadonlyMap<string, Collection.Collection>;
  zone: Zone;
  now: Posix;
}>;

export function context(
  session: Session,
  grades: ReadonlyMap<string, PieceGrade>,
  progress: ReadonlyMap<string, PieceProgress>,
): Context {
  return {
    grades,
    progress,
    membership: Collection.membership(session.collections),
    zone: session.zone,
    now: session.now,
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

/** The practice time and the day of the last practice, or else the day the piece was last opened, or else the day it was added, if it was. */
export function whenParts(
  zone: Zone,
  now: Posix,
  progress: PieceProgress | undefined,
  piece: Piece.Piece,
): readonly string[] {
  if (progress !== undefined)
    return [
      Format.practiceTime(progress.practiceMs),
      Format.shortDay(zone, now, progress.lastPracticedAt),
    ];
  const day = (time: Posix) => lowerRelative(Format.shortDay(zone, now, time));
  if (Piece.wasOpened(piece)) return [`Opened ${day(piece.lastOpenedAt)}`];
  if (piece.addedAt === 0) return [];
  return [`Added ${day(piece.addedAt)}`];
}

function lowerRelative(day: string): string {
  return day === "Today" || day === "Yesterday" ? day.toLowerCase() : day;
}
