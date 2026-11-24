/**
 * What is heard in a passage, before any interpretation: its notes, the moments at which notes begin, and which note follows which.
 * Observations are worked out once for a passage and never revised. What has been heard by a given moment is in `heard.ts`.
 */

import {
  type LineNote,
  previousInLine,
  previousInPart,
} from "#state/harmonicAnalysis/engine/observations/melodicLines.ts";
import { metricWeight } from "#state/harmonicAnalysis/engine/observations/metricWeight.ts";
import { outerVoiceByEvent } from "#state/harmonicAnalysis/engine/observations/outerVoices.ts";
import {
  type PitchClass,
  pitchClassOf,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import {
  secondsBetween,
  secondsOf,
} from "#state/harmonicAnalysis/engine/observations/secondsBetween.ts";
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
 * `measureNumber` is the number printed for its measure, and `heardMeasure` which measure of the passage it falls in, counted from 1 in the order the measures are heard.
 * `beatLength` is the length of one beat in whole notes, and `bpm` the tempo in quarter notes per minute.
 */
export type ObservedEvent = Readonly<{
  index: number;
  onset: number;
  measureNumber: number;
  heardMeasure: number;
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
  const events = withHeardMeasures(
    steps.map((step, index) => eventOf(step, index, start, identified)),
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

/**
 * The events with the measure each falls in, counted in the order heard rather than by the printed numbers,
 * which skip an ending not played and start again where a repeat is played out.
 * A new measure is counted wherever an event begins a measure of its own, and each whole measure passed in which no note begins counts as well.
 * This is a count of what a listener hears, not a rule of music theory, so it needs no source of its own;
 * the rules that read phrase lengths and measure positions keep theirs.
 */
function withHeardMeasures(
  events: readonly Omit<ObservedEvent, "heardMeasure">[],
): ObservedEvent[] {
  const counted: ObservedEvent[] = [];
  for (const event of events) {
    const before = counted.at(-1);
    const heardMeasure =
      before === undefined
        ? 1
        : before.heardMeasure + measuresPassed(before, event);
    counted.push({ ...event, heardMeasure });
  }
  return counted;
}

/** How many measures begin after one event up to and including the measure of the next, at least one wherever the next begins a measure of its own. */
function measuresPassed(
  before: Pick<ObservedEvent, "onset" | "measureStart" | "measureLength">,
  event: Pick<ObservedEvent, "measureStart">,
): number {
  if (event.measureStart === before.measureStart) return 0;
  const whole = (event.measureStart - before.onset) / before.measureLength;
  return Math.max(1, Math.ceil(whole - MEASURE_TOLERANCE));
}

/** How far short of a whole measure, as a share of one, a stretch may fall and still count as one: room for rounding in score positions. */
const MEASURE_TOLERANCE = 1e-6;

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
): Omit<ObservedEvent, "heardMeasure"> {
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
