/**
 * Whether a note outside a chord can decorate it as a passing or neighbor tone.
 * Such a note is checked against the note before it in its line as it is struck,
 * and stays pending until the next note in its line shows how it is left.
 */
import {
  type Heard,
  previousInLine,
} from "#state/harmonicAnalysis/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/observations/observations.ts";
import {
  isStep,
  type PitchClass,
} from "#state/harmonicAnalysis/observations/pitch.ts";

/** A note outside a chord, waiting for the next note in its line. */
export type Pending = Readonly<{
  noteId: number;
  midi: number;
  eventIndex: number;
  /** Whether the line reached the note moving up (1) or down (-1). */
  direction: number;
  beforeMidi: number;
  /** Whether the note before it is a member of the chord, rather than a first passing tone. */
  isFromMember: boolean;
}>;

/**
 * How the note outside the chord is reached, or undefined when it cannot begin a passing or neighbor tone over it:
 * by step from a member, or by step onward from a passing tone that was itself reached from a member, as two passing tones fill a fourth.
 */
export function approachOver(
  heard: Heard,
  note: ObservedNote,
  members: readonly PitchClass[],
  pending: readonly Pending[],
): Pending | undefined {
  const before = previousInLine(heard, note);
  if (before === undefined || !isStep(before.midi, note.midi)) return undefined;
  const direction = Math.sign(note.midi - before.midi);
  const isFromMember = members.includes(before.pitchClass);
  const isSecondPassing = pending.some(
    (each) =>
      each.noteId === before.id &&
      each.isFromMember &&
      each.direction === direction,
  );
  if (!isFromMember && !isSecondPassing) return undefined;
  return {
    noteId: note.id,
    midi: note.midi,
    eventIndex: note.eventIndex,
    direction,
    beforeMidi: before.midi,
    isFromMember,
  };
}

/**
 * Whether the next note in the line completes a passing or neighbor tone: going on by step in the same direction,
 * to a member or after a note reached from a member, or returning by step to the member it left.
 */
export function isLeftWell(
  pending: Pending,
  after: ObservedNote,
  isAfterMember: boolean,
): boolean {
  if (!isStep(pending.midi, after.midi)) return false;
  if (Math.sign(after.midi - pending.midi) !== pending.direction)
    return (
      pending.isFromMember && isAfterMember && after.midi === pending.beforeMidi
    );
  return isAfterMember || pending.isFromMember;
}
