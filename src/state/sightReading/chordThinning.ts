/**
 * Chord thinning: each chord of three or more notes reduced to its lowest and highest notes, so that the melody on top and the bass below remain.
 * A chord is the notes one hand plays at once in one voice.
 */
import { filterMap, gatherWith, maximum, minimum } from "#core/list.ts";
import type { Note, Step } from "#state/score/step.ts";

/**
 * Whether some hand plays a chord of three or more notes in one voice.
 */
export function hasThickChords(steps: readonly Step[]): boolean {
  return steps.some((step) => chordsOf(step).some((chord) => chord.length > 2));
}

/**
 * The steps with every chord reduced to its outer notes.
 */
export function steps(given: readonly Step[]): Step[] {
  return given.map((step) => {
    const chords = chordsOf(step);
    return {
      ...step,
      notes: step.notes.filter((note) => isOuterIn(chords, note)),
    };
  });
}

function chordsOf(step: Step): Note[][] {
  return gatherWith(isInSameChord, step.notes).map(([first, rest]) => [
    first,
    ...rest,
  ]);
}

function isInSameChord(a: Note, b: Note): boolean {
  return a.hand === b.hand && a.voice === b.voice;
}

/**
 * Whether a note is the lowest or highest of its chord, the one among the step's chords that holds it.
 */
function isOuterIn(chords: readonly (readonly Note[])[], note: Note): boolean {
  const chord = chords.find((each) =>
    each.slice(0, 1).some((first) => isInSameChord(note, first)),
  );
  return chord === undefined || outerMidis(chord).includes(note.midi);
}

function outerMidis(chord: readonly Note[]): number[] {
  const midis = chord.map((note) => note.midi);
  return filterMap((midi) => midi, [minimum(midis), maximum(midis)]);
}
