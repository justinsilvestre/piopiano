/**
 * Piece rows with the controls and assistant notes of the user's own pieces, and the confirmation that
 * takes a row's place while its piece is being deleted.
 */
import * as Piece from "#state/library/piece.ts";
import type { Context } from "#state/page/libraryPieceRow.ts";
import type { Model } from "#state/page/ownPieces.ts";
import type { Session } from "#state/session.ts";

/** What every row needs, gathered once for each view. */
export type Rows = Readonly<{
  session: Session;
  found: Context;
  own: Model;
}>;

export function isConfirming(own: Model, piece: Piece.Piece): boolean {
  return !Piece.isBuiltIn(piece) && own.confirmingDelete === piece.id;
}
