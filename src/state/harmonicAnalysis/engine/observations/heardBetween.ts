/**
 * Parts of the music heard, found by where they lie rather than by reading everything heard,
 * so that a question about a few measures costs the same however much has been heard before them.
 */
import type { Heard } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";

/** The notes heard that begin at the events from the first given up to, but not including, the second, in the order they begin. */
export function notesStruckBetween(
  heard: Heard,
  from: number,
  to: number = heard.eventIndex + 1,
): readonly ObservedNote[] {
  return heard.notes.slice(
    firstNoteAt(heard.notes, from),
    firstNoteAt(heard.notes, to),
  );
}

/** The index of the first event heard that begins at or after the time, or one past the latest event where none does. */
export function firstEventFrom(heard: Heard, time: number): number {
  return firstReaching(heard.events, (event) => event.onset, time);
}

/** The index in the notes, which go in the order they begin, of the first that begins at the event or later. */
export function firstNoteAt(
  notes: readonly ObservedNote[],
  event: number,
): number {
  return firstReaching(notes, (note) => note.eventIndex, event);
}

/** The index of the first item whose value reaches the target, in items ordered by that value, found by halving the range searched. */
function firstReaching<Item>(
  items: readonly Item[],
  measureOf: (item: Item) => number,
  target: number,
): number {
  let low = 0;
  let high = items.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (measureOf(items[middle] as Item) < target) low = middle + 1;
    else high = middle;
  }
  return low;
}
