/** Piece rows in the library's list, with the controls and assistant notes of the user's own pieces. */
import type { Piece } from "#state/library/piece.ts";
import type { Rows } from "#state/page/libraryRows.ts";
import { OwnPieceRowRow } from "#view/page/OwnPieceRow.tsx";

/** A row naming the piece's collection, or "Added by you", when `withCollection` is set. */
export function LibraryRowsRow({
  rows,
  withCollection,
  piece,
}: {
  rows: Rows;
  withCollection: boolean;
  piece: Piece;
}) {
  return (
    <OwnPieceRowRow
      rows={{
        session: rows.session,
        found: rows.found,
        own: rows.model.own,
      }}
      withCollection={withCollection}
      piece={piece}
      place="library"
    />
  );
}
