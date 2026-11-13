/**
 * A piece in a collection's preview in the library: its title, composer, and grade, with its scores once it is practiced.
 * Several previews sit side by side on wide screens.
 */
import type { Piece } from "#state/library/piece.ts";
import { people } from "#state/page/libraryPieceRow.ts";
import type { PieceGrade } from "#state/sightReading/pieceGrade.ts";
import { inlineText } from "#state/ui/gradeLabel.ts";

/** The composer, if they are to be named, and the grade, as in "Robert Schumann · Grade 3". */
export function byline(
  withComposer: boolean,
  grade: PieceGrade | undefined,
  piece: Piece,
): string {
  return [withComposer ? people(piece) : "", inlineText(grade)]
    .filter((part) => part !== "")
    .join(" · ");
}
