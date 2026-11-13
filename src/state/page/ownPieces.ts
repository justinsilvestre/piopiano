/**
 * The actions on the user's own pieces wherever they are listed: the ⋯ menu, the edit details dialog,
 * the delete confirmation, and asking the assistant again.
 */
import { ActionType } from "#state/app/actionType.ts";
import type { AppAction } from "#state/app/appAction.ts";
import { actions } from "#state/app/appAction.ts";
import { dispatch, type Effect, focus } from "#state/app/effect.ts";
import type { Subscription } from "#state/app/subscription.ts";
import { type Update, updated } from "#state/app/updated.ts";
import * as EditDetailsDialog from "#state/page/editDetailsDialog.ts";
import * as LibraryDetails from "#state/page/libraryDetails.ts";
import { isLibraryDetailsAction } from "#state/page/libraryDetailsActions.ts";
import * as OwnPieceMenu from "#state/page/ownPieceMenu.ts";
import type { Place } from "#state/page/ownPiecesActions.ts";

/**
 * `openMenu` holds the id of the piece whose ⋯ menu is open, and `confirmingDelete` the id of the piece
 * whose deletion waits for confirmation.
 */
export type Model = Readonly<{
  editing: LibraryDetails.Model | undefined;
  openMenu: string | undefined;
  confirmingDelete: string | undefined;
}>;

export const init: Model = {
  editing: undefined,
  openMenu: undefined,
  confirmingDelete: undefined,
};

/** Handles the actions of the own pieces at one place, and those of the details form that is open there. */
export function update(action: AppAction, model: Model): Update<Model> {
  if (isLibraryDetailsAction(action)) return updateDetails(action, model);
  switch (action.type) {
    case ActionType.OWN_PIECES_MENU_TOGGLED:
      return updated({
        ...model,
        openMenu: toggled(action.id, model.openMenu),
      });
    case ActionType.OWN_PIECES_MENU_CLOSED:
      return updated({ ...model, openMenu: undefined });
    case ActionType.OWN_PIECES_EDIT_PRESSED:
      return updated(
        {
          ...model,
          editing: LibraryDetails.init(action.piece),
          openMenu: undefined,
        },
        focus(
          EditDetailsDialog.focusId,
          actions.ownPiecesDialogFocused(action.place),
        ),
      );
    case ActionType.OWN_PIECES_RETRY_PRESSED:
      return updated(
        model,
        dispatch(
          actions.ownPiecesAskAssistantRequested(
            "FillIn",
            action.id,
            action.place,
          ),
        ),
      );
    case ActionType.OWN_PIECES_DELETE_PRESSED:
      return updated({
        ...model,
        confirmingDelete: action.id,
        openMenu: undefined,
      });
    case ActionType.OWN_PIECES_DELETE_CONFIRMED:
      return updated(
        { ...model, confirmingDelete: undefined },
        dispatch(
          actions.ownPiecesDeletePieceRequested(action.id, action.place),
        ),
      );
    case ActionType.OWN_PIECES_DELETE_CANCELLED:
      return updated({ ...model, confirmingDelete: undefined });
    default:
      return updated(model);
  }
}

function updateDetails(action: AppAction, model: Model): Update<Model> {
  if (model.editing === undefined) return updated(model);
  const [editing, effects] = LibraryDetails.update(action, model.editing);
  return updated({ ...model, editing }, ...effects.map(detailsEffect));
}

function toggled(id: string, open: string | undefined): string | undefined {
  return open === id ? undefined : id;
}

/** Turns the form's requests into the own pieces' requests. */
function detailsEffect(effect: Effect): Effect {
  if (effect.type !== "dispatch") return effect;
  const { action } = effect;
  switch (action.type) {
    case ActionType.LIBRARY_DETAILS_SAVE_REQUESTED:
      return dispatch(
        actions.ownPiecesEditDetailsRequested(
          action.id,
          action.details,
          action.place,
        ),
      );
    case ActionType.LIBRARY_DETAILS_CLOSE_REQUESTED:
      return dispatch(
        actions.ownPiecesDismissProposalsRequested(action.id, action.place),
      );
    case ActionType.LIBRARY_DETAILS_ASK_REQUESTED:
      return dispatch(
        actions.ownPiecesAskAssistantRequested(
          "Propose",
          action.id,
          action.place,
        ),
      );
    default:
      return effect;
  }
}

/** Closes the open ⋯ menu on Escape or a press outside it, and cancels the details dialog on Escape. */
export function subscriptions(
  model: Model,
  place: Place,
): readonly Subscription[] {
  return [
    ...(model.openMenu === undefined
      ? []
      : OwnPieceMenu.subscriptions(
          model.openMenu,
          actions.ownPiecesMenuClosed(place),
        )),
    ...(model.editing === undefined
      ? []
      : EditDetailsDialog.subscriptions(place)),
  ];
}
