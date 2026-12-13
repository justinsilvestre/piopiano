/**
 * Ornament removal: trills, mordents, turns, tremolos on one note, and grace notes taken away, so that only the main notes remain.
 */
import type { Note, Step } from "#state/score/step.ts";

/**
 * Whether the music has ornaments to take away and none that cannot be: a tremolo between two notes is written as two notes of the wrong length, so it has no plain reading.
 */
export function canRemove(given: readonly Step[]): boolean {
  const notes = given.flatMap((step) => step.notes);
  return (
    notes.some(isOrnamented) &&
    !notes.some((note) => note.tremolo === "Alternating")
  );
}

/**
 * The steps with every ornament taken away.
 */
export function steps(given: readonly Step[]): Step[] {
  return given.map((step) => ({ ...step, notes: step.notes.map(plain) }));
}

function isOrnamented(note: Note): boolean {
  return note.ornament !== undefined || note.tremolo !== undefined;
}

function plain(note: Note): Note {
  return { ...note, ornament: undefined, graceMidis: [], tremolo: undefined };
}
