import { pitchKey } from "#web/excerpt-pitch.ts";

/**
 * Removes the ties that reach past the excerpt's edges: tie ends in the first measure whose start lies before it,
 * and tie starts in the last measure whose end lies after it. The notes themselves stay.
 */
export function cutTiesAtEdges(first: Element, last: Element) {
  removeUnmatchedTies(notesOf(first), "stop", "start");
  removeUnmatchedTies(notesOf(last).reverse(), "start", "stop");
}

/** Walks the notes in order and removes ties of `type` that no earlier tie of `partner` type opened. */
function removeUnmatchedTies(notes: Element[], type: string, partner: string) {
  const open = new Set<string>();
  for (const note of notes) {
    const key = pitchKey(note);
    const ties = tiesOf(note, type);
    if (ties.length > 0 && !open.delete(key))
      for (const tie of ties) tie.remove();
    if (tiesOf(note, partner).length > 0) open.add(key);
    removeEmptyNotations(note);
  }
}

function notesOf(measure: Element): Element[] {
  return [...measure.querySelectorAll(":scope > note")];
}

function tiesOf(note: Element, type: string): Element[] {
  return [
    ...note.querySelectorAll(
      `:scope > tie[type="${type}"], :scope > notations > tied[type="${type}"]`,
    ),
  ];
}

/** Removes a note's `<notations>` element once it has nothing left in it. */
export function removeEmptyNotations(note: Element) {
  for (const notations of note.querySelectorAll(":scope > notations"))
    if (notations.children.length === 0) notations.remove();
}
