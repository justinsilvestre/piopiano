/** Building blocks shared by the pattern detectors: the notes struck in an excerpt and the references to them. */
import { sortBy } from "#core/compare.ts";
import type { Hand } from "#state/score/hand.ts";
import type { Note, Step } from "#state/score/step.ts";

/** A note of an excerpt, named by the index of its step and its MIDI number. */
export type NoteRef = Readonly<{
  stepIndex: number;
  midi: number;
}>;

/** A note together with the step at which it is struck. */
export type Struck = Readonly<{
  step: Step;
  note: Note;
}>;

/** The notes struck in an excerpt, in step order: every note except those held over by a tie. */
export function struck(steps: readonly Step[]): Struck[] {
  const found: Struck[] = [];
  for (const step of steps)
    for (const note of step.notes)
      if (!note.tiedFromPrevious) found.push({ step, note });
  return found;
}

/** The struck notes for which the test holds. */
export function struckWhere(
  isCovered: (each: Struck) => boolean,
  steps: readonly Step[],
): NoteRef[] {
  return refsOf(struck(steps).filter(isCovered));
}

export function refsOf(structs: readonly Struck[]): NoteRef[] {
  return structs.map((each) => ({
    stepIndex: each.step.index,
    midi: each.note.midi,
  }));
}

/** The steps at which a hand strikes notes, each with the notes it strikes there. */
export function inHandSteps(
  hand: Hand,
  steps: readonly Step[],
): (readonly [Step, readonly Note[]])[] {
  const found: (readonly [Step, readonly Note[]])[] = [];
  for (const step of steps) {
    const notes = step.notes.filter(
      (note) => note.hand === hand && !note.tiedFromPrevious,
    );
    if (notes.length > 0) found.push([step, notes]);
  }
  return found;
}

/** Applies a detector to each hand separately and joins the results in step order. */
export function byHand(
  detect: (hand: Hand, steps: readonly Step[]) => readonly NoteRef[],
  steps: readonly Step[],
): NoteRef[] {
  return unique([...detect("RightHand", steps), ...detect("LeftHand", steps)]);
}

/** Removes repeated references and puts them in step order. */
export function unique(refs: readonly NoteRef[]): NoteRef[] {
  return dropRepeats(sortBy((ref) => [ref.stepIndex, ref.midi], refs));
}

/** Removes each reference equal to the one before it. */
function dropRepeats(refs: readonly NoteRef[]): NoteRef[] {
  const kept: NoteRef[] = [];
  for (let index = refs.length - 1; index >= 0; index--) {
    const item = refs[index] as NoteRef;
    const next = kept[kept.length - 1];
    if (
      next === undefined ||
      item.stepIndex !== next.stepIndex ||
      item.midi !== next.midi
    )
      kept.push(item);
  }
  return kept.reverse();
}
