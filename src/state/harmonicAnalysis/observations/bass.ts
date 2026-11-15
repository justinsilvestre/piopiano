/**
 * The bass at each event: the note the harmony stands on there, which is not always the lowest note sounding.
 * Kostka finds the "real" bass by its metric placement, duration, and register, and the primary bass note of a measure
 * outlasting the notes around it (Kostka, Payne & Almén, pp. 115, 134). In a keyboard texture whose bass strikes a note and rests,
 * the right hand's notes above the rest do not become the bass, so a bass note is kept while its line rests, for a time the analysis assumes.
 */
import { assumptions } from "#state/harmonicAnalysis/engine/assumptions.ts";
import type {
  ObservedEvent,
  ObservedNote,
} from "#state/harmonicAnalysis/observations/observations.ts";

/** For each event, the id of the note in the bass there, if any. Each event's bass depends only on the notes heard by then. */
export function bassByEvent(
  events: readonly ObservedEvent[],
  notes: readonly ObservedNote[],
  nextInLine: ReadonlyMap<number, number>,
): readonly (number | undefined)[] {
  const basses: (number | undefined)[] = [];
  let latest: ObservedNote | undefined;
  for (const event of events) {
    const sounding = event.soundingIds.flatMap((id) => notes[id] ?? []);
    const held =
      latest !== undefined && isHeldInTheEar(latest, event, notes, nextInLine)
        ? [latest]
        : [];
    latest = lowestOf([...sounding, ...held]);
    basses.push(latest?.id);
  }
  return basses;
}

/** Whether a bass note that has stopped sounding is still heard as the bass: its line has struck nothing since, and it was struck recently enough. */
function isHeldInTheEar(
  bass: ObservedNote,
  event: ObservedEvent,
  notes: readonly ObservedNote[],
  nextInLine: ReadonlyMap<number, number>,
): boolean {
  const nextId = nextInLine.get(bass.id);
  const next = nextId === undefined ? undefined : notes[nextId];
  return (
    (next === undefined || next.onset > event.onset) &&
    event.onset <
      bass.onset +
        event.measureLength * assumptions.measuresABassIsHeardThroughRests
  );
}

function lowestOf(notes: readonly ObservedNote[]): ObservedNote | undefined {
  return notes.reduce<ObservedNote | undefined>(
    (lowest, note) =>
      lowest === undefined || note.midi < lowest.midi ? note : lowest,
    undefined,
  );
}
