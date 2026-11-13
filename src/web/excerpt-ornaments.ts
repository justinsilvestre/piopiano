import { removeEmptyNotations } from "#web/excerpt-ties.ts";

/** Removes grace notes and ornament marks such as trills, mordents, and turns. The main notes stay. */
export function removeOrnaments(measures: Element[]) {
  for (const measure of measures)
    for (const note of measure.querySelectorAll(":scope > note")) {
      if (note.querySelector(":scope > grace")) note.remove();
      for (const ornaments of note.querySelectorAll(
        ":scope > notations > ornaments",
      ))
        ornaments.remove();
      removeEmptyNotations(note);
    }
}
