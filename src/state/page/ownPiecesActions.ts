import { ActionType } from "#state/app/actionType.ts";
import type { Piece } from "#state/library/piece.ts";

/** The page whose own pieces the action belongs to. */
export type Place = "home" | "library";

/** The actions of the user's own pieces. The last four are requests that `Main` carries out. */
export const ownPiecesActions = {
  ownPiecesMenuToggled: (id: string, place: Place) =>
    ({ type: ActionType.OWN_PIECES_MENU_TOGGLED, id, place }) as const,
  ownPiecesMenuClosed: (place: Place) =>
    ({ type: ActionType.OWN_PIECES_MENU_CLOSED, place }) as const,
  ownPiecesEditPressed: (piece: Piece, place: Place) =>
    ({ type: ActionType.OWN_PIECES_EDIT_PRESSED, piece, place }) as const,
  ownPiecesDialogFocused: (place: Place) =>
    ({ type: ActionType.OWN_PIECES_DIALOG_FOCUSED, place }) as const,
  ownPiecesRetryPressed: (id: string, place: Place) =>
    ({ type: ActionType.OWN_PIECES_RETRY_PRESSED, id, place }) as const,
  ownPiecesDeletePressed: (id: string, place: Place) =>
    ({ type: ActionType.OWN_PIECES_DELETE_PRESSED, id, place }) as const,
  ownPiecesDeleteConfirmed: (id: string, place: Place) =>
    ({ type: ActionType.OWN_PIECES_DELETE_CONFIRMED, id, place }) as const,
  ownPiecesDeleteCancelled: (place: Place) =>
    ({ type: ActionType.OWN_PIECES_DELETE_CANCELLED, place }) as const,
};

export type OwnPiecesAction = ReturnType<
  (typeof ownPiecesActions)[keyof typeof ownPiecesActions]
>;

export const isOwnPiecesAction = (action: {
  type: string;
}): action is OwnPiecesAction => action.type.startsWith("ownPieces/");
