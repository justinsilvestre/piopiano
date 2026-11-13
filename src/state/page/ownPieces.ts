/**
 * The actions on the user's own pieces wherever they are listed: the ⋯ menu, the edit details dialog,
 * the delete confirmation, and asking the assistant again.
 */
import { ActionType } from "#state/app/actionType.ts";
import type { AppAction } from "#state/app/appAction.ts";
import { actions } from "#state/app/appAction.ts";
import { focus } from "#state/app/effect.ts";
import { type PageUpdate, pageUpdated } from "#state/app/pageUpdate.ts";
import type { Subscription } from "#state/app/subscription.ts";
import type { Purpose } from "#state/assistant/status.ts";
import type { Details } from "#state/library/piece.ts";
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

/** What the own pieces ask of the app: changes to a piece, its deletion, and the assistant's help. */
export type AppRequest =
  | {
      readonly kind: "EditDetails";
      readonly id: string;
      readonly details: Details;
    }
  | { readonly kind: "DeletePiece"; readonly id: string }
  | {
      readonly kind: "AskAssistant";
      readonly purpose: Purpose;
      readonly id: string;
    }
  | { readonly kind: "DismissProposals"; readonly id: string };

type Next = PageUpdate<Model, AppRequest>;

/** Handles the actions of the own pieces at one place, and those of the details form that is open there. */
export function update(action: AppAction, model: Model): Next {
  if (isLibraryDetailsAction(action)) return updateDetails(action, model);
  switch (action.type) {
    case ActionType.OWN_PIECES_MENU_TOGGLED:
      return pageUpdated({
        ...model,
        openMenu: toggled(action.id, model.openMenu),
      });
    case ActionType.OWN_PIECES_MENU_CLOSED:
      return pageUpdated({ ...model, openMenu: undefined });
    case ActionType.OWN_PIECES_EDIT_PRESSED:
      return pageUpdated(
        {
          ...model,
          editing: LibraryDetails.init(action.piece),
          openMenu: undefined,
        },
        [
          focus(
            EditDetailsDialog.focusId,
            actions.ownPiecesDialogFocused(action.place),
          ),
        ],
      );
    case ActionType.OWN_PIECES_RETRY_PRESSED:
      return pageUpdated(
        model,
        [],
        [{ kind: "AskAssistant", purpose: "FillIn", id: action.id }],
      );
    case ActionType.OWN_PIECES_DELETE_PRESSED:
      return pageUpdated({
        ...model,
        confirmingDelete: action.id,
        openMenu: undefined,
      });
    case ActionType.OWN_PIECES_DELETE_CONFIRMED:
      return pageUpdated(
        { ...model, confirmingDelete: undefined },
        [],
        [{ kind: "DeletePiece", id: action.id }],
      );
    case ActionType.OWN_PIECES_DELETE_CANCELLED:
      return pageUpdated({ ...model, confirmingDelete: undefined });
    default:
      return pageUpdated(model);
  }
}

function updateDetails(action: AppAction, model: Model): Next {
  if (model.editing === undefined) return pageUpdated(model);
  const [editing, effects, requests] = LibraryDetails.update(
    action,
    model.editing,
  );
  return pageUpdated(
    { ...model, editing },
    effects,
    requests.map(detailsRequest),
  );
}

function toggled(id: string, open: string | undefined): string | undefined {
  return open === id ? undefined : id;
}

/** Turns the form's requests into the own pieces' requests. */
function detailsRequest(request: LibraryDetails.AppRequest): AppRequest {
  switch (request.kind) {
    case "Save":
      return { kind: "EditDetails", id: request.id, details: request.details };
    case "Close":
      return { kind: "DismissProposals", id: request.id };
    case "Ask":
      return { kind: "AskAssistant", purpose: "Propose", id: request.id };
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
