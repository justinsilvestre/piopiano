/** The modal dialog for editing a piece's details. Escape or a press on the backdrop cancels. */
import type { Subscription } from "#state/app/subscription.ts";
import * as LibraryDetails from "#state/page/libraryDetails.ts";
import type { Place } from "#state/page/libraryDetailsActions.ts";

/** The id of the field that takes the focus when the dialog opens. */
export const focusId = LibraryDetails.titleFieldId;

export function subscriptions(place: Place): readonly Subscription[] {
  return [
    { type: "keyDown", key: "Escape", action: LibraryDetails.cancel(place) },
  ];
}
