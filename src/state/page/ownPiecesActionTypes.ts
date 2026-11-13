export const ownPiecesActionTypes = {
  OWN_PIECES_MENU_TOGGLED: "ownPieces/menuToggled",
  OWN_PIECES_MENU_CLOSED: "ownPieces/menuClosed",
  OWN_PIECES_EDIT_PRESSED: "ownPieces/editPressed",
  OWN_PIECES_DIALOG_FOCUSED: "ownPieces/dialogFocused",
  OWN_PIECES_RETRY_PRESSED: "ownPieces/retryPressed",
  OWN_PIECES_DELETE_PRESSED: "ownPieces/deletePressed",
  OWN_PIECES_DELETE_CONFIRMED: "ownPieces/deleteConfirmed",
  OWN_PIECES_DELETE_CANCELLED: "ownPieces/deleteCancelled",
  OWN_PIECES_EDIT_DETAILS_REQUESTED: "ownPieces/editDetailsRequested",
  OWN_PIECES_DELETE_PIECE_REQUESTED: "ownPieces/deletePieceRequested",
  OWN_PIECES_ASK_ASSISTANT_REQUESTED: "ownPieces/askAssistantRequested",
  OWN_PIECES_DISMISS_PROPOSALS_REQUESTED: "ownPieces/dismissProposalsRequested",
} as const;
