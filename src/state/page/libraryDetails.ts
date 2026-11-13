/**
 * The form for editing a piece's details in the library. It shows which details the assistant
 * filled in, and lets the user ask the assistant and keep any of its proposals.
 */

import { ActionType } from "#state/app/actionType.ts";
import type { AppAction } from "#state/app/appAction.ts";
import { actions } from "#state/app/appAction.ts";
import { dispatch, type Effect } from "#state/app/effect.ts";
import { type Update, updated } from "#state/app/updated.ts";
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

/**
 * Returns the form, or nothing once it is closed. `Close` ends editing without saving: the requests
 * to save, close, and ask are actions of the form that the page's own pieces turn into their own.
 */
export function update(
  action: AppAction,
  model: Model,
): Update<Model | undefined> {
  switch (action.type) {
    case ActionType.LIBRARY_DETAILS_CHANGED:
      return updated<Model | undefined, []>({
        ...model,
        details: action.details,
      });
    case ActionType.LIBRARY_DETAILS_SUBMITTED:
      return updated(
        undefined,
        dispatch(
          actions.libraryDetailsSaveRequested(
            model.id,
            model.details,
            action.place,
          ),
        ),
      );
    case ActionType.LIBRARY_DETAILS_CANCELLED:
      return updated(
        undefined,
        dispatch(actions.libraryDetailsCloseRequested(model.id, action.place)),
      );
    case ActionType.LIBRARY_DETAILS_ASK_PRESSED:
      return updated<Model | undefined, [Effect]>(
        model,
        dispatch(actions.libraryDetailsAskRequested(model.id, action.place)),
      );
    default:
      return updated<Model | undefined, []>(model);
  }
}
