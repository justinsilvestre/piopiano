/**
 * A chord offered behind others may go on behind the chords preferred next, over the bass that the way of hearing preferred holds under them.
 * Its claim names only the bass where it begins, so where that bass moves on within the chord's span, the screen names the notes it moves through.
 */
import type { ChordHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { Observations } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { nameOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import { wordsWithArticle } from "#state/harmonicAnalysis/patterns/chord.ts";

/** The chord's claim with each note of the bass under its span, where the bass moves, or undefined where one note holds the bass throughout. */
export function movingBassClaimOf(
  observations: Observations,
  chord: ChordHypothesis,
): string | undefined {
  const names = bassNamesUnder(observations, chord);
  if (names.length < 2) return undefined;
  const bass =
    names.length > NOTES_LISTED
      ? `a bass that begins on ${names[0]} and moves on`
      : `a bass that moves through ${listed(names)}`;
  return `The notes here form ${wordsWithArticle(chord.chord)}, over ${bass}.`;
}

/** The most notes of a moving bass named one by one. A longer line is named by its first note, so that the sentence stays short. */
const NOTES_LISTED = 4;

/**
 * The names of the chord's real bass notes over its span, in order, each once for as long as it holds.
 * A note in the bass that only fills in the chord as an inner voice is passed over, as the chord's inversion passes over it.
 */
function bassNamesUnder(
  observations: Observations,
  chord: ChordHypothesis,
): readonly string[] {
  const end = chord.end ?? Number.POSITIVE_INFINITY;
  const first = chord.basses.filter((each) => each.from <= chord.start).at(-1);
  const later = chord.basses.filter(
    (each) => each.from > chord.start && each.from < end,
  );
  const names: string[] = [];
  for (const { noteId, realNoteId } of [...(first ? [first] : []), ...later]) {
    const id = realNoteId ?? noteId;
    const note = id === undefined ? undefined : observations.notes[id];
    const name = note && nameOf(note.spelling);
    if (name !== undefined && names.at(-1) !== name) names.push(name);
  }
  return names;
}

function listed(names: readonly string[]): string {
  return names.length < 2
    ? names.join("")
    : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}
