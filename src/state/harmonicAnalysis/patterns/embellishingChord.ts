/** Embellishing chords: chords that decorate a harmony the way an embellishing tone decorates a note, named by the motion of their bass. */
import { isStep } from "#state/harmonicAnalysis/observations/pitch.ts";
import type { Chord } from "#state/harmonicAnalysis/patterns/chord.ts";
import type { Numeral } from "#state/harmonicAnalysis/patterns/numeral.ts";
import {
  burstein,
  type Pattern,
} from "#state/harmonicAnalysis/patterns/pattern.ts";

export type ChordRole = "Passing" | "Neighbor";

export const passingDominantChord: Pattern = {
  id: "passing-dominant-chord",
  name: "Passing dominant chord",
  layer: "Function",
  definition:
    "V⁴₃ or vii°⁶ between I and I⁶, whose bass passes by step from the bass of one to the bass of the other, so that it embellishes the tonic harmony.",
  citation: burstein(199),
  presupposes: ["dominant-function", "tonic-function"],
};

export const neighborDominantChord: Pattern = {
  id: "neighbor-dominant-chord",
  name: "Neighbor dominant chord",
  layer: "Function",
  definition:
    "V⁴₃ or vii°⁶ between two I chords, whose bass leaves the tonic by step and returns to it, so that it embellishes the tonic harmony.",
  citation: burstein(200),
  presupposes: ["dominant-function", "tonic-function"],
};

export const embellishingChordPatterns: readonly Pattern[] = [
  passingDominantChord,
  neighborDominantChord,
];

export const embellishingChordConditions = {
  chords:
    "V⁴₃ or vii°⁶ lies between tonic triads of the same key, each in root position or first inversion.",
  passingBass: "Its bass passes by step between theirs, in one direction.",
  neighborBass: "Its bass leaves theirs by step and returns to it.",
} as const;

/** Whether the chord with the numeral is V⁴₃ or vii°⁶, the dominant chords with the second degree in the bass. */
export function isDominantOverSecondDegree(
  chord: Chord,
  numeral: Numeral,
  bassMember: number,
): boolean {
  if (numeral.kind !== "Diatonic") return false;
  return numeral.degree === 5
    ? chord.quality === "DominantSeventh" && bassMember === 2
    : numeral.degree === 7 &&
        chord.quality === "Diminished" &&
        bassMember === 1;
}

/** The role the bass gives a chord between two others, from the MIDI pitches of the three basses, if it gives one. */
export function roleOfBass(
  beforeMidi: number,
  midi: number,
  afterMidi: number,
): ChordRole | undefined {
  if (!isStep(beforeMidi, midi) || !isStep(midi, afterMidi)) return undefined;
  if (afterMidi === beforeMidi) return "Neighbor";
  const isOnward = Math.sign(afterMidi - midi) === Math.sign(midi - beforeMidi);
  return isOnward ? "Passing" : undefined;
}
