/** Harmonic sequences: a segment of chords repeated in succession, transposed in a regular pattern, named by the motion of their roots. */
import {
  letterIndexOf,
  modulo,
  pitchClassOf,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import type { Chord } from "#state/harmonicAnalysis/patterns/chord.ts";
import {
  burstein,
  type Definition,
  kostka,
  type Pattern,
} from "#state/harmonicAnalysis/patterns/pattern.ts";

export const sequence: Pattern = {
  id: "sequence",
  name: "Sequence",
  layer: "Phrase",
  definition:
    "A segment of music repeated one or more times in succession, transposed in a regular pattern. The segment may be as short as one harmony or as long as several measures.",
  citation: burstein(304),
  presupposes: [],
};

export const strictChromaticSequence: Pattern = {
  id: "strict-chromatic-sequence",
  name: "Strict chromatic sequence",
  layer: "Phrase",
  definition:
    "A sequence whose interval of transposition always spans the same number of half steps, so that its chords keep their qualities, where a diatonic sequence keeps the size of the interval and lets its quality change.",
  citation: burstein(446),
  presupposes: ["sequence"],
};

type SequenceEntry = Pattern &
  Readonly<{
    /** How far each root moves from the one before, in letter names upward, modulo 7, as a cycle that repeats. */
    rootSteps: readonly number[];
    /** What every chord of the sequence must be, where the type sets a condition on its chords. */
    admits?: (chord: Chord, bassMember: number) => boolean;
  }>;

const sequenceType = (
  id: string,
  name: string,
  definition: string,
  page: number,
  rootSteps: readonly number[],
  admits?: SequenceEntry["admits"],
): SequenceEntry => ({
  id,
  name,
  layer: "Phrase",
  definition,
  citation: burstein(page),
  presupposes: ["sequence"],
  rootSteps,
  ...(admits === undefined ? {} : { admits }),
});

const isMajorOrMinor = (chord: Chord) =>
  chord.quality === "Major" || chord.quality === "Minor";

/** Kostka's definitions where they differ from Burstein's, by sequence type. */
const kostkaVariants: Readonly<Record<string, Definition>> = {
  "descending-fifths-sequence": {
    text: "Kostka calls any run of roots falling a fifth or rising a fourth a circle-of-fifths progression, even one of two chords, and the most basic root movement in tonal harmony.",
    citation: kostka(97),
  },
  "down-fourth-up-second-sequence": {
    text: "Kostka gives Pachelbel's Canon in D as its standard example.",
    citation: kostka(107),
  },
  "parallel-sixth-chords-sequence": {
    text: "Kostka does not require the series to descend, and hears its chords as passing between the chords at either end rather than functioning as usual.",
    citation: kostka(118),
  },
};

export const sequenceTypes: readonly SequenceEntry[] = [
  sequenceType(
    "descending-fifths-sequence",
    "Descending-fifths sequence",
    "A sequence whose roots move alternately up a fourth and down a fifth, so that each root lies a fifth below the one before.",
    308,
    [3],
  ),
  sequenceType(
    "ascending-fifths-sequence",
    "Ascending-fifths sequence",
    "A sequence whose roots move alternately up a fifth and down a fourth, every triad in it major or minor.",
    309,
    [4],
    isMajorOrMinor,
  ),
  sequenceType(
    "down-third-up-fourth-sequence",
    "Down-a-third, up-a-fourth sequence",
    "A sequence whose roots move alternately down a third and up a fourth. In its 5–6 variant every other chord is in first inversion, so that the bass rises by step.",
    311,
    [5, 3],
  ),
  sequenceType(
    "down-fourth-up-second-sequence",
    "Down-a-fourth, up-a-second sequence",
    "A sequence whose roots move alternately down a fourth and up a step, sometimes called a Romanesca. In a variant every other chord is in first inversion, so that the bass falls by step.",
    312,
    [4, 1],
  ),
  sequenceType(
    "parallel-sixth-chords-sequence",
    "Parallel sixth chords",
    "A sequence of triads in first inversion, each a step lower than the one before.",
    313,
    [6],
    (_, bassMember) => bassMember === 1,
  ),
].map((entry) => {
  const variant = kostkaVariants[entry.id];
  return variant === undefined ? entry : { ...entry, variants: [variant] };
});

/** How far the second chord's root lies above the first's, in letter names, modulo 7. */
export function rootStep(from: Chord, to: Chord): number {
  return modulo(letterIndexOf(to.root) - letterIndexOf(from.root), 7);
}

/**
 * Whether the run of chords is transposed strictly: each chord a fixed number of half steps from the one a segment before it,
 * and of the same quality.
 */
export function isStrict(
  chords: readonly Chord[],
  segmentLength: number,
): boolean {
  const shifts = chords.slice(segmentLength).map((chord, index) => {
    const earlier = chords[index] as Chord;
    return chord.quality === earlier.quality
      ? modulo(pitchClassOf(chord.root) - pitchClassOf(earlier.root), 12)
      : undefined;
  });
  return shifts.every((each) => each !== undefined && each === shifts[0]);
}

/** The fewest chords that make a sequence: a two-chord segment and one transposed repetition of it (Burstein & Straus, p. 305). */
export const FEWEST_CHORDS = 4;
