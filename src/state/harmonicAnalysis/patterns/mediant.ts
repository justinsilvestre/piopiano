/** Mediant relationships: two major or minor triads whose roots lie a third apart, told apart by their modes and the notes they share. */
import { pitchClassOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import {
  type Chord,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import {
  kostka,
  type Pattern,
} from "#state/harmonicAnalysis/patterns/pattern.ts";

export const diatonicMediant: Pattern = {
  id: "diatonic-mediant-relationship",
  name: "Diatonic mediant relationship",
  layer: "Harmony",
  definition:
    "Two triads of opposite modes whose roots are a third apart and that share two notes, as two triads of one diatonic scale do.",
  citation: kostka(443),
  presupposes: ["triad-Major", "triad-Minor"],
};

export const chromaticMediant: Pattern = {
  id: "chromatic-mediant-relationship",
  name: "Chromatic mediant relationship",
  layer: "Harmony",
  definition:
    "Two triads, or the triads of two seventh chords, that are both major or both minor and whose roots are a major or minor third apart, as spelled or enharmonically.",
  citation: kostka(321),
  presupposes: ["triad-Major", "triad-Minor"],
};

export const doublyChromaticMediant: Pattern = {
  id: "doubly-chromatic-mediant-relationship",
  name: "Doubly chromatic mediant relationship",
  layer: "Harmony",
  definition:
    "Two triads of opposite modes whose roots are a major or minor third apart, as spelled or enharmonically, and that share no note.",
  citation: kostka(444),
  presupposes: ["triad-Major", "triad-Minor"],
};

export const mediantChain: Pattern = {
  id: "mediant-chain",
  name: "Mediant chain",
  layer: "Harmony",
  definition:
    "A succession of chords each linked to the next by the same chromatic mediant relationship, which, carried on, returns to the first chord and divides the octave equally.",
  citation: kostka(445),
  presupposes: ["chromatic-mediant-relationship"],
};

export const mediantPatterns: readonly Pattern[] = [
  diatonicMediant,
  chromaticMediant,
  doublyChromaticMediant,
  mediantChain,
];

/** The mediant relationship between two chords, if their roots are a third apart and each has a major or minor triad. */
export function mediantRelationOf(
  first: Chord,
  second: Chord,
): Pattern | undefined {
  const modes = [modeOf(first), modeOf(second)];
  const distance =
    (pitchClassOf(second.root) - pitchClassOf(first.root) + 12) % 12;
  if (modes.includes(undefined) || ![3, 4, 8, 9].includes(distance))
    return undefined;
  if (modes[0] === modes[1]) return chromaticMediant;
  const shared = triadOf(first).filter((each) =>
    triadOf(second).includes(each),
  ).length;
  return shared === 2
    ? diatonicMediant
    : shared === 0
      ? doublyChromaticMediant
      : undefined;
}

function modeOf(chord: Chord): "Major" | "Minor" | undefined {
  if (["Major", "MajorSeventh", "DominantSeventh"].includes(chord.quality))
    return "Major";
  if (["Minor", "MinorSeventh"].includes(chord.quality)) return "Minor";
  return undefined;
}

function triadOf(chord: Chord): readonly number[] {
  return pitchClassesOf(chord).slice(0, 3);
}
