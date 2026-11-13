/**
 * The pieces Home suggests: pieces the user has not practiced, at a grade and the grade below it.
 * Pieces opened but not practiced come first, the most recently opened first.
 * The rest follow in an order that changes from day to day but stays the same through a day.
 */
import { modBy } from "#core/basics.ts";
import { sortBy } from "#core/compare.ts";
import { partition } from "#core/list.ts";
import type { Piece } from "#state/library/piece.ts";
import type { PieceProgress } from "#state/progress/pieceProgress.ts";
import type { PieceGrade } from "#state/sightReading/pieceGrade.ts";

/** How many pieces are suggested. */
const count = 5;

/** The known grades and the progress of pieces by piece id, and today's local day number from `Calendar.dayNumber`. */
export type Lookups = Readonly<{
  grades: ReadonlyMap<string, PieceGrade>;
  progress: ReadonlyMap<string, PieceProgress>;
  day: number;
}>;

/** Suggests pieces at the given grade, from 0 for Initial up, and the grade below it. */
export function suggest(
  lookups: Lookups,
  grade: number,
  pieces: readonly Piece[],
): Piece[] {
  const candidates = pieces.filter((piece) =>
    isCandidate(lookups, grade, piece),
  );
  const [opened, unopened] = partition(
    (piece) => piece.lastOpenedAt > 0,
    candidates,
  );
  return [
    ...sortBy((piece) => [-piece.lastOpenedAt, piece.id], opened),
    ...sortBy(
      (piece) => [dailyRank(lookups.day, piece.id), piece.id],
      unopened,
    ),
  ].slice(0, count);
}

function isCandidate(lookups: Lookups, grade: number, piece: Piece): boolean {
  if (lookups.progress.has(piece.id)) return false;
  const pieceGrade = lookups.grades.get(piece.id);
  return (
    pieceGrade !== undefined &&
    (pieceGrade.grade === grade || pieceGrade.grade === grade - 1)
  );
}

/** A number that orders pieces the same way all through a day and differently on another day. */
function dailyRank(day: number, pieceId: string): number {
  return xorShift(xorShift(stringHash(pieceId) ^ stringHash(String(day))));
}

/** A polynomial hash of a string, kept below 2^31 so that every step stays exact in JavaScript numbers. */
function stringHash(text: string): number {
  let hash = 7;
  for (const char of text)
    hash = modBy(2147483647, hash * 31 + (char.codePointAt(0) as number));
  return hash;
}

/** One round of the xorshift generator, which mixes the bits of a 32-bit number. */
function xorShift(number: number): number {
  const first = number ^ (number << 13);
  const second = first ^ (first >>> 17);
  return (second ^ (second << 5)) >>> 0;
}
