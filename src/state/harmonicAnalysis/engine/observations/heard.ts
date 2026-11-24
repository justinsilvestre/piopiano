/**
 * The music heard up to an event: observations as a listener has them at that moment.
 * Everything the analysis reads about the passage goes through here, so no part of it can depend on music not yet heard.
 */

import { firstNoteAt } from "#state/harmonicAnalysis/engine/observations/heardBetween.ts";
import type {
  Observations,
  ObservedEvent,
  ObservedNote,
} from "#state/harmonicAnalysis/engine/observations/observations.ts";

export type Heard = Readonly<{
  observations: Observations;
  /** The latest event heard, or one past the last event once the music has stopped (see `hasStopped`). */
  eventIndex: number;
  /** When the latest event begins, or when the last note stops once the music has stopped, in whole notes from the start of the passage. */
  time: number;
  /** The notes heard so far, in the order they begin. */
  notes: readonly ObservedNote[];
  /** The events heard so far. */
  events: readonly ObservedEvent[];
}>;

/**
 * The music heard up to the event. An index one past the last event is the end of the passage, where the music stops:
 * it is heard only once the last notes have ended, as a listener hears that the music has stopped.
 */
export function heardUpTo(
  observations: Observations,
  eventIndex: number,
): Heard {
  const events = observations.events.slice(0, eventIndex + 1);
  const onset = events.at(-1)?.onset ?? 0;
  return {
    observations,
    eventIndex,
    time:
      eventIndex < observations.events.length
        ? onset
        : Math.max(onset, ...observations.notes.map((note) => note.end)),
    notes: observations.notes.slice(
      0,
      firstNoteAt(observations.notes, eventIndex + 1),
    ),
    events,
  };
}

/** Whether the music has stopped: the last notes of the passage have ended, and nothing follows them. */
export function hasStopped(heard: Heard): boolean {
  return heard.eventIndex >= heard.observations.events.length;
}

/** The latest event heard: once the music has stopped, the last event of the passage. */
export function lastEventHeard(heard: Heard): number {
  return Math.min(heard.eventIndex, heard.observations.events.length - 1);
}

export function noteOf(heard: Heard, id: number): ObservedNote | undefined {
  const note = heard.observations.notes[id];
  return note !== undefined && note.eventIndex <= heard.eventIndex
    ? note
    : undefined;
}

export function previousInLine(
  heard: Heard,
  note: ObservedNote,
): ObservedNote | undefined {
  const id = heard.observations.previousInLine.get(note.id);
  return id === undefined ? undefined : noteOf(heard, id);
}

/** The note after the given one in its line, once it has been heard. */
export function nextInLine(
  heard: Heard,
  note: ObservedNote,
): ObservedNote | undefined {
  const id = heard.observations.nextInLine.get(note.id);
  return id === undefined ? undefined : noteOf(heard, id);
}

/** The note before the given one in its part, which a rest does not interrupt, once it has been heard. */
export function previousInPart(
  heard: Heard,
  note: ObservedNote,
): ObservedNote | undefined {
  const id = heard.observations.previousInPart.get(note.id);
  return id === undefined ? undefined : noteOf(heard, id);
}

/** The note after the given one in its part, once it has been heard. */
export function nextInPart(
  heard: Heard,
  note: ObservedNote,
): ObservedNote | undefined {
  const id = heard.observations.nextInPart.get(note.id);
  return id === undefined ? undefined : noteOf(heard, id);
}

/** Whether the note has stopped sounding by the latest event. Until then, how long it lasts is not yet known. */
export function hasEnded(heard: Heard, note: ObservedNote): boolean {
  return note.end <= heard.time;
}

/** Whether the note has ended and its line has been silent since. */
export function isFollowedBySilence(heard: Heard, note: ObservedNote): boolean {
  const next = nextInLine(heard, note);
  return hasEnded(heard, note) && (next === undefined || next.onset > note.end);
}

/** How long the note has sounded so far, up to its end. */
export function heardLength(heard: Heard, note: ObservedNote): number {
  return Math.min(note.end, heard.time) - note.onset;
}

export function eventOf(
  heard: Heard,
  index: number,
): ObservedEvent | undefined {
  return index <= heard.eventIndex ? heard.events[index] : undefined;
}

/** The notes sounding at an event already heard, from the highest down. */
export function soundingAt(
  heard: Heard,
  eventIndex: number,
): readonly ObservedNote[] {
  return eventIndex <= heard.eventIndex
    ? (heard.observations.soundingByEvent[eventIndex] ?? [])
    : [];
}

/** The note in the bass at an event already heard, which may have stopped sounding while its line rests (see `outerVoices.ts`). */
export function bassAt(
  heard: Heard,
  eventIndex: number,
): ObservedNote | undefined {
  const id =
    eventIndex <= heard.eventIndex
      ? heard.observations.bassByEvent[eventIndex]
      : undefined;
  return id === undefined ? undefined : heard.observations.notes[id];
}

/** The note in the top voice at an event already heard, which may have stopped sounding while its line rests (see `outerVoices.ts`). */
export function topAt(
  heard: Heard,
  eventIndex: number,
): ObservedNote | undefined {
  const id =
    eventIndex <= heard.eventIndex
      ? heard.observations.topByEvent[eventIndex]
      : undefined;
  return id === undefined ? undefined : heard.observations.notes[id];
}
