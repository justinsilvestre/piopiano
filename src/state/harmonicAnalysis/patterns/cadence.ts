/** Cadences, and the phrases they close. */
import {
  type PitchClass,
  pitchClassOf,
} from "#state/harmonicAnalysis/observations/pitch.ts";
import type { Chord } from "#state/harmonicAnalysis/patterns/chord.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";
import {
  isDominantOfKey,
  isTonic,
  type Numeral,
} from "#state/harmonicAnalysis/patterns/numeral.ts";
import {
  burstein,
  kostka,
  type Pattern,
} from "#state/harmonicAnalysis/patterns/pattern.ts";

export const authenticCadence: Pattern = {
  id: "authentic-cadence",
  name: "Authentic cadence",
  layer: "Cadence",
  definition:
    "A phrase's harmonic goal reached by a tonic triad after some form of V or vii°.",
  citation: kostka(145),
  variants: [
    {
      text: "Burstein defines it as V or V⁷ moving to I at the end of a phrase, and adds that both chords are almost always in root position.",
      citation: burstein(112),
    },
  ],
  presupposes: ["diatonic-chord", "phrase"],
};

export const perfectAuthenticCadence: Pattern = {
  id: "perfect-authentic-cadence",
  name: "Perfect authentic cadence",
  layer: "Cadence",
  definition:
    "An authentic cadence from V or V⁷ to I, both in root position, with the tonic in the melody over the I. Any other authentic cadence is imperfect.",
  citation: kostka(145),
  presupposes: ["authentic-cadence"],
};

export const imperfectAuthenticCadence: Pattern = {
  id: "imperfect-authentic-cadence",
  name: "Imperfect authentic cadence",
  layer: "Cadence",
  definition: "Any authentic cadence that is not perfect.",
  citation: kostka(145),
  variants: [
    {
      text: "Burstein names it by the melody alone: an authentic cadence whose melody ends on the third or fifth degree, the third or fifth of the tonic chord.",
      citation: burstein(113),
    },
  ],
  presupposes: ["authentic-cadence"],
};

export const halfCadence: Pattern = {
  id: "half-cadence",
  name: "Half cadence",
  layer: "Cadence",
  definition:
    "A phrase that comes to rest on V, whatever chord comes before it.",
  citation: kostka(147),
  variants: [
    {
      text: "Burstein defines it as a cadence ending on a V triad, almost always in root position.",
      citation: burstein(112),
    },
  ],
  presupposes: ["diatonic-chord", "phrase"],
};

export const phrase: Pattern = {
  id: "phrase",
  name: "Phrase",
  layer: "Phrase",
  definition: "A fairly self-contained musical idea that ends with a cadence.",
  citation: kostka(150),
  variants: [
    {
      text: "Burstein calls it the basic unit of tonal music, like a sentence in language. Where it ends depends on its rhythm and melody as well as its chords.",
      citation: burstein(112),
    },
  ],
  presupposes: [],
};

/** The conditions of a cadence's definition, as the analysis checks them. */
export const cadenceConditions = {
  authenticChords:
    "A tonic triad follows some form of V or vii° in the same key.",
  halfChord: "The music arrives at V.",
  phraseGoal:
    "It is the harmonic goal of a phrase, which the analysis cannot tell yet.",
} as const;

/** Whether moving from one chord to the next in the same key reaches an authentic cadence's goal: V or vii° to I. */
export function isAuthenticArrival(
  approach: Numeral | undefined,
  goal: Numeral | undefined,
): boolean {
  return (
    approach !== undefined &&
    goal !== undefined &&
    isDominantOfKey(approach) &&
    isTonic(goal)
  );
}

/** Whether a chord can be the goal of a half cadence: the major triad on the fifth degree of its key. */
export function isHalfCadenceGoal(
  chord: Chord,
  numeral: Numeral | undefined,
): boolean {
  return (
    numeral?.kind === "Diatonic" &&
    numeral.degree === 5 &&
    chord.quality === "Major"
  );
}

/** Whether an authentic cadence is perfect: both chords in root position, and the tonic the highest note as the goal arrives. */
export function isPerfect(
  approachBassMember: number,
  goalBassMember: number,
  highest: PitchClass | undefined,
  key: Key,
): boolean {
  return (
    approachBassMember === 0 &&
    goalBassMember === 0 &&
    highest === pitchClassOf(key.tonic)
  );
}

/**
 * How much of a cadence's definition the music is known to meet. An authentic cadence is a tonic triad after some form of V or vii°,
 * and a half cadence ends on V; both chords' conditions are met wherever the cadence is proposed.
 * Each also has to be the goal of a phrase, which nothing in the analysis can tell yet, so that condition always counts as unmet.
 */
export function cadenceFit(kind: "Authentic" | "Half"): number {
  return kind === "Authentic" ? 2 / 3 : 1 / 2;
}
