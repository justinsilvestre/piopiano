/** The line that lets the user check, before playing, that the notes of their instrument reach the app. */

import * as Note from "#state/ui/note.ts";

/** The invitation shown before any key is heard, which is the longest text of the line. */
export const invitation = "Play any key to check your keyboard";

/** The invitation, or the name of the last note heard. */
export function inputCheckText(heard: number | undefined): string {
  return heard === undefined ? invitation : `✓ Heard ${Note.name(heard)}`;
}
