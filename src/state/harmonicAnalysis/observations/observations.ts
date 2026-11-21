/**
 * What is heard in a passage, before any interpretation: its notes, the moments at which notes begin, and which note follows which.
 * Observations are worked out once for a passage and never revised. What has been heard by a given moment is in `heard.ts`.
 */

import {
  type LineNote,
  previousInLine,
  previousInPart,
} from "#state/harmonicAnalysis/observations/melodicLines.ts";
import { metricWeight } from "#state/harmonicAnalysis/observations/metricWeight.ts";
import { outerVoiceByEvent } from "#state/harmonicAnalysis/observations/outerVoices.ts";
import {
  type PitchClass,
  pitchClassOf,
} from "#state/harmonicAnalysis/observations/pitch.ts";
import {
  secondsBetween,
  secondsOf,
} from "#state/harmonicAnalysis/observations/secondsBetween.ts";
import type { Hand } from "#state/score/hand.ts";
import type { KeySignature } from "#state/score/keySignature.ts";
import type { TimeSignature } from "#state/score/measure.ts";
import type { Spelling } from "#state/score/notation.ts";
import type { Step } from "#state/score/step.ts";

/** A note as heard. Times are in whole notes from the start of the passage. `id` is the note's place in the passage, in the order notes begin. */
export type ObservedNote = Readonly<{
  id: number;
  midi: number;
  pitchClass: PitchClass;
  spelling: Spelling;
  onset: number;
  end: number;
  hand: Hand;
  voice: number;
  /** The event at which the note begins. */
  eventIndex: number;
}>;

/**
 * A moment at which at least one note begins. Event `n` is step `n` of the score.
 * `beatLength` is the length of one beat in whole notes, and `bpm` the tempo in quarter notes per minute.
 */
export type ObservedEvent = Readonly<{
  index: number;
  onset: number;
  measureNumber: number;
  measureStart: number;
  measureLength: number;
  beatLength: number;
  bpm: number;
  metricWeight: number;
  keySignature: KeySignature;
  timeSignature: TimeSignature;
  /** The notes that begin here, from the highest down. */
  struckIds: readonly number[];
  /** The notes that sound here, whether they begin here or earlier, from the highest down. */
  soundingIds: readonly number[];
}>;

export type Observations = Readonly<{
  notes: readonly ObservedNote[];
  events: readonly ObservedEvent[];
  /** For each note, by id, the note before it in its melodic line. */
  previousInLine: ReadonlyMap<number, number>;
  /** For each note, by id, the note after it in its melodic line. */
  nextInLine: ReadonlyMap<number, number>;
  /** For each note, by id, the note before it in its part, and after it, which a rest does not interrupt (see `melodicLines.ts`). */
  previousInPart: ReadonlyMap<number, number>;
  nextInPart: ReadonlyMap<number, number>;
  /** For each event, the notes struck there, from the highest down. */
  struckByEvent: readonly (readonly ObservedNote[])[];
  /** For each event, the notes sounding there, from the highest down. */
  soundingByEvent: readonly (readonly ObservedNote[])[];
  /** For each event, the id of the note in the bass there, and in the top voice (see `outerVoices.ts`). */
  bassByEvent: readonly (number | undefined)[];
  topByEvent: readonly (number | undefined)[];
}>;

export function observe(steps: readonly Step[]): Observations {
  const start = steps[0]?.timestamp ?? 0;
  const notes = steps.flatMap((step, eventIndex) =>
    step.notes
      .filter((note) => !note.tiedFromPrevious)
      .map((note) => ({
        midi: note.midi,
        pitchClass: pitchClassOf(note.spelling),
        spelling: note.spelling,
        onset: step.timestamp - start,
        end: step.timestamp - start + note.durationWholeNotes,
        hand: note.hand,
        voice: note.voice,
        eventIndex,
      }))
      .sort((a, b) => b.midi - a.midi),
  );
  const identified = notes.map((note, id) => ({ id, ...note }));
  const events = steps.map((step, index) =>
    eventOf(step, index, start, identified),
  );
  const lineNotes = lineNotesOf(identified, events);
  const previous = previousInLine(lineNotes);
  const previousPart = previousInPart(lineNotes);
  const nextPart = reversed(previousPart);
  return {
    notes: identified,
    events,
    struckByEvent: events.map((event) =>
      event.struckIds.flatMap((id) => identified[id] ?? []),
    ),
    soundingByEvent: events.map((event) =>
      event.soundingIds.flatMap((id) => identified[id] ?? []),
    ),
    previousInLine: previous,
    nextInLine: reversed(previous),
    previousInPart: previousPart,
    nextInPart: nextPart,
    bassByEvent: outerVoiceByEvent(events, identified, nextPart, "Bass"),
    topByEvent: outerVoiceByEvent(events, identified, nextPart, "Top"),
  };
}

function reversed(links: ReadonlyMap<number, number>): Map<number, number> {
  return new Map([...links].map(([after, before]) => [before, after]));
}

/** The notes with their start and end in seconds of the music as performed. */
function lineNotesOf(
  notes: readonly ObservedNote[],
  events: readonly ObservedEvent[],
): LineNote[] {
  const times = eventTimes(events);
  return notes.map((note) => {
    const event = events[note.eventIndex];
    const start = times[note.eventIndex] ?? 0;
    const length =
      event === undefined ? 0 : secondsOf(note.end - note.onset, event);
    return { ...note, start, end: start + length };
  });
}

/** When each event begins, in seconds from the first. */
function eventTimes(events: readonly ObservedEvent[]): number[] {
  const times: number[] = [];
  events.forEach((event, index) => {
    const before = events[index - 1];
    times.push(
      before === undefined
        ? 0
        : (times[index - 1] ?? 0) + secondsBetween(before, event),
    );
  });
  return times;
}

function eventOf(
  step: Step,
  index: number,
  start: number,
  notes: readonly ObservedNote[],
): ObservedEvent {
  const onset = step.timestamp - start;
  return {
    index,
    onset,
    measureNumber: step.measureNumber,
    measureStart: step.measureStart - start,
    measureLength: step.timeSignature.beats / step.timeSignature.beatType,
    beatLength: step.beatLength,
    bpm: step.bpm,
    metricWeight: metricWeight(
      step.timestamp - step.measureStart,
      step.timeSignature,
    ),
    keySignature: step.keySignature,
    timeSignature: step.timeSignature,
    struckIds: notes
      .filter((note) => note.eventIndex === index)
      .map((note) => note.id),
    soundingIds: notes
      .filter((note) => note.eventIndex <= index && note.end > onset)
      .sort((a, b) => b.midi - a.midi)
      .map((note) => note.id),
  };
}
