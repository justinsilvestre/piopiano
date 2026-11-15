/** Which accidental a note needs in front of it on the staff, given the key signature and the notes before it in its measure. */
import type { Spelling } from "#state/score/notation.ts";

/** A spelled note with its key, so that its octave is known. */
type SpelledNote = Readonly<{ spelling: Spelling; midi: number }>;

const SHARPS_IN_ORDER = ["F", "C", "G", "D", "A", "E", "B"];
const SIGNS: Readonly<Record<number, string>> = {
  [-2]: "𝄫",
  [-1]: "♭",
  0: "♮",
  1: "♯",
  2: "𝄪",
};

/**
 * The accidental to write before the note, or undefined where none is needed.
 * An accidental lasts to the end of its measure, on its own line or space only. `fifths` counts the signature's sharps, or minus its flats.
 */
export function writtenAccidental(
  note: SpelledNote,
  fifths: number,
  earlierInMeasure: readonly SpelledNote[],
): string | undefined {
  const sameLine = earlierInMeasure.filter(
    (each) =>
      each.spelling.letter === note.spelling.letter &&
      octaveOf(each) === octaveOf(note),
  );
  const inForce =
    sameLine.at(-1)?.spelling.alter ??
    signatureAlter(note.spelling.letter, fifths);
  return note.spelling.alter === inForce
    ? undefined
    : SIGNS[note.spelling.alter];
}

/** How the key signature alters the letter: 1 for a sharp, -1 for a flat, 0 for neither. */
function signatureAlter(letter: string, fifths: number): number {
  const place = SHARPS_IN_ORDER.indexOf(letter);
  if (fifths > 0) return place < fifths ? 1 : 0;
  return 6 - place < -fifths ? -1 : 0;
}

function octaveOf({ spelling, midi }: SpelledNote): number {
  return Math.floor((midi - spelling.alter) / 12);
}
