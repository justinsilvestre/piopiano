/**
 * What a way of hearing the music carries from event to event so that every note outside its chord is explained by a catalog pattern,
 * a passing or neighbor tone. Such a note is checked against the notes before it in its line as it is struck,
 * and stays pending until the note after it in its line shows how it is left. A note whose line has not gone on yet is still open, not unexplained.
 */
import {
  type Heard,
  nextInLine,
  noteOf,
  previousInLine,
} from "#state/harmonicAnalysis/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/observations/observations.ts";
import { isStep } from "#state/harmonicAnalysis/observations/pitch.ts";
import {
  type Chord,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";

/** A note outside its chord, waiting for the next note in its line. */
export type Pending = Readonly<{
  note: ObservedNote;
  /** Whether the line reached the note moving up (1) or down (-1). */
  direction: number;
  before: ObservedNote;
  isBeforeChordTone: boolean;
  /** Whether the note can be the second of two passing tones in a row, the first reached from a chord tone. */
  isSecondPassing: boolean;
}>;

export type Memory = Readonly<{
  /** Whether each recent note is a member of the chord of the span it begins in, for the notes after it in its line to be checked against. */
  isChordTone: ReadonlyMap<number, boolean>;
  pending: readonly Pending[];
  /** The same for the same memory, so that ways of hearing the music that remember the same can be merged. */
  signature: string;
}>;

export const emptyMemory: Memory = {
  isChordTone: new Map(),
  pending: [],
  signature: "",
};

/** The memory after the notes struck at the latest event, heard against the chord sounding there, or undefined when a note cannot be explained. */
export function remembered(
  heard: Heard,
  memory: Memory,
  chord: Chord,
): Memory | undefined {
  const struck = struckNotes(heard);
  const members = pitchClassesOf(chord);
  const isChordTone = new Map(memory.isChordTone);
  for (const note of struck)
    isChordTone.set(note.id, members.includes(note.pitchClass));
  const pending: Pending[] = [];
  for (const each of memory.pending) {
    const after = nextInLine(heard, each.note);
    if (after?.eventIndex !== heard.eventIndex) pending.push(each);
    else if (!isLeftWell(each, after, isChordTone.get(after.id) ?? false))
      return undefined;
  }
  for (const note of struck.filter((each) => !isChordTone.get(each.id))) {
    const approach = approachOf(heard, note, isChordTone);
    if (approach === undefined) return undefined;
    pending.push(approach);
  }
  return memoryOf(recent(heard, isChordTone), pending);
}

/** How the note outside its chord is reached, or undefined when it cannot begin a passing or neighbor tone. */
function approachOf(
  heard: Heard,
  note: ObservedNote,
  isChordTone: ReadonlyMap<number, boolean>,
): Pending | undefined {
  const before = previousInLine(heard, note);
  if (before === undefined || !isStep(before.midi, note.midi)) return undefined;
  const direction = Math.sign(note.midi - before.midi);
  const isBeforeChordTone = isChordTone.get(before.id) ?? false;
  const earlier = previousInLine(heard, before);
  const isSecondPassing =
    !isBeforeChordTone &&
    earlier !== undefined &&
    (isChordTone.get(earlier.id) ?? false) &&
    isStep(earlier.midi, before.midi) &&
    Math.sign(before.midi - earlier.midi) === direction;
  return isBeforeChordTone || isSecondPassing
    ? { note, direction, before, isBeforeChordTone, isSecondPassing }
    : undefined;
}

/**
 * Whether the next note in the line completes a passing or neighbor tone: returning by step to a chord tone it left,
 * or going on by step to a chord tone, or to a second passing tone after one reached from a chord tone.
 */
function isLeftWell(
  pending: Pending,
  after: ObservedNote,
  isAfterChordTone: boolean,
): boolean {
  const { note, direction, before, isBeforeChordTone } = pending;
  if (!isStep(note.midi, after.midi)) return false;
  if (Math.sign(after.midi - note.midi) !== direction)
    return isBeforeChordTone && isAfterChordTone && after.midi === before.midi;
  return isAfterChordTone || isBeforeChordTone;
}

function struckNotes(heard: Heard): readonly ObservedNote[] {
  return (heard.events[heard.eventIndex]?.struckIds ?? []).flatMap((id) => {
    const note = noteOf(heard, id);
    return note === undefined ? [] : [note];
  });
}

/** The notes that a note still to come in their line can look back to: those with fewer than two notes after them heard. */
function recent(
  heard: Heard,
  isChordTone: ReadonlyMap<number, boolean>,
): ReadonlyMap<number, boolean> {
  return new Map(
    [...isChordTone].filter(([id]) => {
      const note = noteOf(heard, id);
      const next = note === undefined ? undefined : nextInLine(heard, note);
      return next === undefined || nextInLine(heard, next) === undefined;
    }),
  );
}

function memoryOf(
  isChordTone: ReadonlyMap<number, boolean>,
  pending: readonly Pending[],
): Memory {
  const statuses = [...isChordTone]
    .sort(([a], [b]) => a - b)
    .map(([id, inside]) => `${id}${inside ? "+" : "-"}`);
  const waiting = pending
    .map(
      (each) =>
        `${each.note.id}${each.isBeforeChordTone ? "c" : ""}${each.isSecondPassing ? "s" : ""}`,
    )
    .sort();
  return {
    isChordTone,
    pending,
    signature: `${statuses.join(",")}|${waiting.join(",")}`,
  };
}
