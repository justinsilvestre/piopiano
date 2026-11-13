import { ActionType } from "#state/app/actionType.ts";
import type { Details } from "#state/library/piece.ts";

/** The page whose edit details form the action belongs to. */
export type Place = "home" | "library";

/** The actions of the form for editing a piece's details. The last three are requests that the page's own pieces carry out. */
export const libraryDetailsActions = {
  libraryDetailsChanged: (details: Details, place: Place) =>
    ({ type: ActionType.LIBRARY_DETAILS_CHANGED, details, place }) as const,
  libraryDetailsSubmitted: (place: Place) =>
    ({ type: ActionType.LIBRARY_DETAILS_SUBMITTED, place }) as const,
  libraryDetailsCancelled: (place: Place) =>
    ({ type: ActionType.LIBRARY_DETAILS_CANCELLED, place }) as const,
  libraryDetailsAskPressed: (place: Place) =>
    ({ type: ActionType.LIBRARY_DETAILS_ASK_PRESSED, place }) as const,
  libraryDetailsSaveRequested: (id: string, details: Details, place: Place) =>
    ({
      type: ActionType.LIBRARY_DETAILS_SAVE_REQUESTED,
      id,
      details,
      place,
    }) as const,
  libraryDetailsCloseRequested: (id: string, place: Place) =>
    ({ type: ActionType.LIBRARY_DETAILS_CLOSE_REQUESTED, id, place }) as const,
  libraryDetailsAskRequested: (id: string, place: Place) =>
    ({ type: ActionType.LIBRARY_DETAILS_ASK_REQUESTED, id, place }) as const,
};

export type LibraryDetailsAction = ReturnType<
  (typeof libraryDetailsActions)[keyof typeof libraryDetailsActions]
>;

export const isLibraryDetailsAction = (action: {
  type: string;
}): action is LibraryDetailsAction => action.type.startsWith("libraryDetails/");
