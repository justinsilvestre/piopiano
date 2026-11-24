/**
 * The usual chord on each degree of a key, as triad or seventh chord (Kostka, Payne & Almén, pp. 55, 58, 62).
 * In major these are the diatonic chords. In minor the sixth and seventh degrees each have two forms (p. 55),
 * so most degrees carry more than one diatonic chord, and the table gives the one used most often on each degree,
 * whose notes mostly belong to the harmonic minor scale (pp. 57–58, 62): the raised seventh in V and vii°, the lowered sixth in ii°, iv and VI.
 */
import {
  modulo,
  type PitchClass,
  pitchClassOf,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import type {
  Family,
  Quality,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import type { Key, Mode } from "#state/harmonicAnalysis/patterns/key.ts";

type Degrees = Readonly<Record<number, Quality>>;

/** The usual quality on each degree, by the semitones from the tonic up to the chord's root. */
const USUAL_QUALITIES: Readonly<
  Record<Mode, Readonly<Record<"Triad" | "Seventh", Degrees>>>
> = {
  Major: {
    Triad: {
      0: "Major",
      2: "Minor",
      4: "Minor",
      5: "Major",
      7: "Major",
      9: "Minor",
      11: "Diminished",
    },
    Seventh: {
      0: "MajorSeventh",
      2: "MinorSeventh",
      4: "MinorSeventh",
      5: "MajorSeventh",
      7: "DominantSeventh",
      9: "MinorSeventh",
      11: "HalfDiminishedSeventh",
    },
  },
  Minor: {
    Triad: {
      0: "Minor",
      2: "Diminished",
      3: "Major",
      5: "Minor",
      7: "Major",
      8: "Major",
      11: "Diminished",
    },
    Seventh: {
      0: "MinorSeventh",
      2: "HalfDiminishedSeventh",
      3: "MajorSeventh",
      5: "MinorSeventh",
      7: "DominantSeventh",
      8: "MajorSeventh",
      11: "DiminishedSeventh",
    },
  },
};

/** The usual quality of the triad or seventh chord on the given root in the key, or undefined where the root is on no degree of the table or the family is another. */
export function usualQualityOf(
  key: Key,
  root: PitchClass,
  family: Family,
): Quality | undefined {
  if (family !== "Triad" && family !== "Seventh") return undefined;
  const degree = modulo(root - pitchClassOf(key.tonic), 12);
  return USUAL_QUALITIES[key.mode][family][degree];
}
