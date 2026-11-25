/**
 * Parts of the music heard, found by where they lie rather than by reading everything heard,
 * so that a question about a few measures costs the same however much has been heard before them.
 */
import type { Heard } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type {
  Observations,
  ObservedNote,
} from "#state/harmonicAnalysis/engine/observations/observations.ts";

/** Times closer than this are the same time. */
const TOLERANCE = 1 / 1024;

/** For each passage, the notes sounding over each range of events already worked out, by range, for ranges heard to their end. */
const soundingByRange = new WeakMap<
  Observations,
  Map<string, readonly ObservedNote[]>
>();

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

/**
 * The notes sounding from the first event given up to, but not including, the second, so far, in the order they begin:
 * those held into the first event from before it, and those struck from it on.
 * A range heard to its end gives the same notes whenever it is asked about, so they are kept once worked out.
 */
export function soundingBetween(
  heard: Heard,
  from: number,
  until: number = Number.POSITIVE_INFINITY,
): readonly ObservedNote[] {
  const isHeardToItsEnd =
    0 <= from && from <= heard.eventIndex && until <= heard.eventIndex + 1;
  if (!isHeardToItsEnd) return soundingSoFar(heard, from, until);
  const known = soundingByRange.get(heard.observations) ?? new Map();
  soundingByRange.set(heard.observations, known);
  const key = `${from}:${until}`;
  const found = known.get(key) ?? soundingSoFar(heard, from, until);
  known.set(key, found);
  return found;
}

function soundingSoFar(
  heard: Heard,
  from: number,
  until: number,
): readonly ObservedNote[] {
  const onset = heard.events[from]?.onset ?? heard.time;
  const firstStruck = Math.min(
    firstNoteAt(heard.notes, from),
    firstNoteAt(heard.notes, until),
  );
  const heldOver = heard.notes
    .slice(0, firstStruck)
    .filter((note) => note.end > onset + TOLERANCE);
  return [...heldOver, ...notesStruckBetween(heard, from, until)];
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
