import type { Ornament } from "#state/score/notation.ts";
import type { Note, Step } from "#state/score/step.ts";

/** The directions, in semitones, in which each ornament leaves its main note. */
const SIDES = {
  Trill: [1],
  UpperMordent: [1],
  LowerMordent: [-1],
  Turn: [1, -1],
  GraceNotes: [],
} as const satisfies Record<Ornament, readonly number[]>;

/**
 * The keys a note's ornament adds besides the note's own:
 * those a half step and a whole step away on the side of its trill, mordent, or turn, and those of the grace notes that ornament it.
 */
export function ornamentKeysOf(note: Note): readonly number[] {
  const graceKeys = note.graceMidis.filter((midi) => midi !== note.midi);
  return [...new Set([...ornamentStartKeysOf(note), ...graceKeys])];
}

/**
 * The keys besides a note's own whose strike may begin the note: those a half step and a whole step away on the side of its trill, mordent, or turn.
 * Grace notes come before the note they ornament, so their keys do not begin it.
 */
export function ornamentStartKeysOf(note: Note): readonly number[] {
  if (note.ornament === undefined) return [];
  return SIDES[note.ornament].flatMap((side) => [
    note.midi + side,
    note.midi + 2 * side,
  ]);
}

/** Whether a key is the note's own or one its ornament adds. */
export function isKeyOf(midi: number, note: Note): boolean {
  return note.midi === midi || ornamentKeysOf(note).includes(midi);
}

/**
 * Whether a key belongs to a note that still sounds at the given step, so that striking it there is neither wrong nor expected.
 * A plain note's own key counts while a note begun at an earlier step lasts into this one.
 * An ornamented note's keys count up to and including the step at which it ends, since an ornament may be played to the note's very end.
 */
export function isKeySoundingAt(
  current: Step,
  midi: number,
  [step, note]: readonly [Step, Note],
): boolean {
  const end = step.performedAt + note.durationWholeNotes;
  if (ornamentKeysOf(note).length > 0)
    return isKeyOf(midi, note) && end > current.performedAt - 1.0e-6;
  return (
    note.midi === midi &&
    step.performedAt < current.performedAt &&
    end > current.performedAt + 1.0e-6
  );
}
