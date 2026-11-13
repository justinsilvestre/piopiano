/** Piece rows in the library's list, with the controls and assistant notes of the user's own pieces. */
import type { Model } from "#state/page/libraryModel.ts";
import type { Context } from "#state/page/libraryPieceRow.ts";
import type { Session } from "#state/session.ts";

/** What every row needs, gathered once for each view. */
export type Rows = Readonly<{
  session: Session;
  found: Context;
  model: Model;
}>;
