/**
 * The form for editing a piece's details in the library. It shows which details the assistant
 * filled in, and lets the user ask the assistant and keep any of its proposals.
 */

import { ActionType } from "#state/app/actionType.ts";
import { type AppAction, actions } from "#state/app/appAction.ts";
import { type PageUpdate, pageUpdated } from "#state/app/pageUpdate.ts";
import type { Details, Piece } from "#state/library/piece.ts";
import type { Place } from "#state/page/libraryDetailsActions.ts";

export type Model = Readonly<{
  id: string;
  details: Details;
}>;

/** The action that cancels editing. */
export function cancel(place: Place) {
  return actions.libraryDetailsCancelled(place);
}

/** The id of the title field. */
export const titleFieldId = fieldId("Title");

export function fieldId(name: string): string {
  return `edit-details-${name.toLowerCase()}`;
}

export function init(piece: Piece): Model {
  return {
    id: piece.id,
    details: {
      title: piece.title,
      composer: piece.composer,
      arranger: piece.arranger,
      genre: piece.genre,
      period: piece.period,
    },
  };
}

/** What the form asks of the page whose own pieces it edits. */
export type AppRequest =
  | { readonly kind: "Save"; readonly id: string; readonly details: Details }
  | { readonly kind: "Close"; readonly id: string }
  | { readonly kind: "Ask"; readonly id: string };

/** Returns the form, or nothing once it is closed. `Close` ends editing without saving. */
export function update(
  action: AppAction,
  model: Model,
): PageUpdate<Model | undefined, AppRequest> {
  switch (action.type) {
    case ActionType.LIBRARY_DETAILS_CHANGED:
      return pageUpdated({ ...model, details: action.details });
    case ActionType.LIBRARY_DETAILS_SUBMITTED:
      return pageUpdated(
        undefined,
        [],
        [{ kind: "Save", id: model.id, details: model.details }],
      );
    case ActionType.LIBRARY_DETAILS_CANCELLED:
      return pageUpdated(undefined, [], [{ kind: "Close", id: model.id }]);
    case ActionType.LIBRARY_DETAILS_ASK_PRESSED:
      return pageUpdated(model, [], [{ kind: "Ask", id: model.id }]);
    default:
      return pageUpdated(model);
  }
}
