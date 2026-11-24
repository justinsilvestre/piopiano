/** Where a spelled note lies in a key: its scale degree, and whether an accidental raises or lowers it against the key's scale. */
import {
  letterIndexOf,
  modulo,
  pitchClassOf,
  transposed,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";
import type { Spelling } from "#state/score/notation.ts";

/** The half steps above the tonic of each degree of the major scale and of the natural minor scale. */
const SCALE_STEPS = {
  Major: [0, 2, 4, 5, 7, 9, 11],
  Minor: [0, 2, 3, 5, 7, 8, 10],
} as const;

/** The degree of the key's scale on the note's letter, from 1 for the tonic, whatever its accidental. */
export function scaleDegreeOf(key: Key, spelling: Spelling): number {
  return modulo(letterIndexOf(spelling) - letterIndexOf(key.tonic), 7) + 1;
}

/**
 * How many half steps the note lies above the key's own note on its letter, or below it where negative.
 * A minor key's raised sixth and seventh degrees count as its own notes, as in its harmonic and melodic forms.
 */
export function alterationOf(key: Key, spelling: Spelling): number {
  const degree = scaleDegreeOf(key, spelling);
  const steps = SCALE_STEPS[key.mode][degree - 1] ?? 0;
  const own = transposed(key.tonic, degree - 1, steps);
  const alteration =
    modulo(pitchClassOf(spelling) - pitchClassOf(own) + 6, 12) - 6;
  const isRaisedFormOfMinor =
    key.mode === "Minor" && degree >= 6 && alteration === 1;
  return isRaisedFormOfMinor ? 0 : alteration;
}

/** Whether the note is the sixth degree a minor sixth above the tonic: the lowered sixth of a major key, or the sixth of a minor key. */
export function isMinorSixthDegree(key: Key, spelling: Spelling): boolean {
  return (
    scaleDegreeOf(key, spelling) === 6 &&
    pitchClassOf(spelling) === modulo(pitchClassOf(key.tonic) + 8, 12)
  );
}
