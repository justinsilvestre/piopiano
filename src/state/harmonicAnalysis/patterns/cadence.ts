/** Cadences, and the phrases they close. */
import {
  type PitchClass,
  pitchClassOf,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import type { Chord } from "#state/harmonicAnalysis/patterns/chord.ts";
import { isTonicSixFour } from "#state/harmonicAnalysis/patterns/embellishingChord.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";
import {
  isDominantOfKey,
  isTonic,
  type Numeral,
} from "#state/harmonicAnalysis/patterns/numeral.ts";
import {
  burstein,
  caplin,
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
      text: "Burstein requires both chords in root position: V or V⁷ moving to I. A phrase that reaches I⁶ instead is an evaded cadence, not an authentic one.",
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
      text: "Burstein requires the V to be a triad in root position: neither V⁷ nor an inversion of V ends a half cadence.",
      citation: burstein(112),
    },
  ],
  presupposes: ["diatonic-chord", "phrase"],
};

export const evadedCadence: Pattern = {
  id: "evaded-cadence",
  name: "Evaded cadence",
  layer: "Cadence",
  definition:
    "A perfect authentic cadence that is expected but averted, because I⁶ takes the place of the I that would end the phrase after V.",
  citation: burstein(176),
  presupposes: ["perfect-authentic-cadence", "phrase"],
};

export const plagalCadence: Pattern = {
  id: "plagal-cadence",
  name: "Plagal cadence",
  layer: "Cadence",
  definition: "IV moving to I at the end of a phrase.",
  citation: burstein(243),
  variants: [
    {
      text: "Kostka groups cadences by their chords: one whose first chord lacks the leading tone and whose second is the tonic is plagal, IV–I being the usual case.",
      citation: kostka(149),
    },
  ],
  presupposes: ["subdominant-function", "tonic-function", "phrase"],
};

export const deceptiveCadence: Pattern = {
  id: "deceptive-cadence",
  name: "Deceptive cadence",
  layer: "Cadence",
  definition:
    "An expected authentic cadence thwarted when V or V⁷ in root position moves to vi instead of I.",
  citation: burstein(274),
  variants: [
    {
      text: "Kostka lets V move to any chord other than I, vi being the usual one, and calls V–vi within a phrase a deceptive progression rather than a cadence.",
      citation: kostka(147),
    },
  ],
  presupposes: ["dominant-function", "phrase"],
};

export const phrygianCadence: Pattern = {
  id: "phrygian-cadence",
  name: "Phrygian cadence",
  layer: "Cadence",
  definition: "A half cadence in a minor key that ends with iv⁶ moving to V.",
  citation: burstein(255),
  variants: [
    {
      text: "Kostka gives the same definition, and adds that the name, from modal polyphony, does not mean the music is in the Phrygian mode.",
      citation: kostka(148),
    },
  ],
  presupposes: ["half-cadence"],
};

export const invertedImperfectAuthenticCadence: Pattern = {
  id: "inverted-imperfect-authentic-cadence",
  name: "Inverted imperfect authentic cadence",
  layer: "Cadence",
  definition:
    "An imperfect authentic cadence from V or V⁷ to I where one chord or both are inverted.",
  citation: kostka(146),
  presupposes: ["imperfect-authentic-cadence"],
};

export const leadingToneImperfectAuthenticCadence: Pattern = {
  id: "leading-tone-imperfect-authentic-cadence",
  name: "Leading-tone imperfect authentic cadence",
  layer: "Cadence",
  definition:
    "An imperfect authentic cadence from a form of vii°, triad or seventh chord in any inversion, to I.",
  citation: kostka(147),
  presupposes: ["imperfect-authentic-cadence"],
};

export const deceptiveProgression: Pattern = {
  id: "deceptive-progression",
  name: "Deceptive progression",
  layer: "Function",
  definition:
    "A dominant followed by a chord other than the tonic, most often V or V⁷ moving to vi, anywhere in a phrase. It is a deceptive cadence only where it is a phrase's goal.",
  citation: kostka(262),
  presupposes: ["dominant-function"],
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

/** A phrase heard from its beginning before any cadence has closed it. */
export const phraseBegun: Pattern = {
  id: "phrase-begun",
  name: "Phrase under way",
  layer: "Phrase",
  definition:
    "A musical idea that has begun and has not yet reached the cadence that would end it as a phrase.",
  citation: kostka(150),
  presupposes: ["phrase"],
};

/**
 * One or more consecutive phrases that a structural cadence closes, the larger unit within which a phrase may be heard as a subphrase
 * (Kostka, Payne & Almén, p. 151).
 */
export const cadencedGroup: Pattern = {
  id: "cadenced-group",
  name: "Cadenced group",
  layer: "Phrase",
  definition:
    "One or more phrases in turn, closed by a perfect authentic cadence, an imperfect authentic one in root position, or a half cadence.",
  citation: kostka(151),
  presupposes: ["phrase"],
};

/** A cadenced group heard from its beginning before a structural cadence has closed it. */
export const cadencedGroupBegun: Pattern = {
  id: "cadenced-group-begun",
  name: "Cadenced group under way",
  layer: "Phrase",
  definition:
    "One or more phrases in turn that have begun and not yet reached the structural cadence that would close them.",
  citation: kostka(151),
  presupposes: ["cadenced-group"],
};

/**
 * The music after a perfect authentic cadence that prolongs the tonic it reached: a closing section of one or more codettas,
 * each from a single chord to a four-measure phrase, whose cadential progressions close only within their own limited scope
 * (Caplin, Cadence, pp. 38–39; glossary, p. 584). It stands at the level of cadenced groups, after the group the cadence closed.
 */
export const closingSection: Pattern = {
  id: "closing-section",
  name: "Closing section",
  layer: "Phrase",
  definition:
    "Music after a perfect authentic cadence that prolongs its tonic, made of one or more codettas, each from a single chord to a four-measure phrase.",
  citation: caplin(38),
  presupposes: ["perfect-authentic-cadence", "cadenced-group"],
};

/**
 * The music after a half cadence that prolongs its dominant, made of one or more ideas supported by that dominant alone,
 * comparable to the codettas of a closing section (Caplin, Cadence, p. 38; glossary, p. 590).
 * Its restatements of the half cadence close only within its own limited scope. It stands at the level of cadenced groups, after the group the half cadence closed.
 */
export const standingOnTheDominant: Pattern = {
  id: "standing-on-the-dominant",
  name: "Standing on the dominant",
  layer: "Phrase",
  definition:
    "Music after a half cadence that prolongs its dominant, made of one or more ideas supported by that dominant alone.",
  citation: caplin(38),
  presupposes: ["half-cadence", "cadenced-group"],
};

/** Whether the pattern is a postcadential unit, which follows a cadence and prolongs the harmony it reached (Caplin, Cadence, pp. 38–39). */
export function isPostcadential(pattern: Pattern): boolean {
  return pattern === closingSection || pattern === standingOnTheDominant;
}

/** The conditions of a cadence's definition, as the analysis checks them. */
export const cadenceConditions = {
  authenticChords:
    "A tonic triad follows some form of V or vii° in the same key.",
  halfChord: "The music arrives at V.",
  evadedChords: "I⁶ follows V or V⁷ in root position in the same key.",
  evadedGoal:
    "I⁶ takes the place of the I that would end a phrase, which the analysis cannot tell yet.",
  plagalChords: "I follows IV in the same key.",
  deceptiveChords: "vi follows V or V⁷ in the same key, both in root position.",
  phrygianChords: "V follows iv⁶ in the same minor key.",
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

/**
 * Whether the chord is the tonic triad of a minor key made major by a Picardy third, raised at the end of a phrase (Burstein & Straus, p. 399;
 * Kostka, Payne & Almén, p. 357). Its numeral reads as V/iv, since in the middle of a phrase such a chord is usually applied to IV,
 * but it may be the goal of a cadence, which ends a phrase.
 */
export function isPicardyThird(chord: Chord, key: Key): boolean {
  return (
    key.mode === "Minor" &&
    chord.quality === "Major" &&
    pitchClassOf(chord.root) === pitchClassOf(key.tonic)
  );
}

/** Whether moving from one chord to the next evades a perfect authentic cadence: V or V⁷ in root position, then I⁶. */
export function isEvasion(
  approach: Numeral | undefined,
  approachBassMember: number,
  goal: Numeral | undefined,
  goalBassMember: number,
): boolean {
  return (
    approach?.kind === "Diatonic" &&
    approach.degree === 5 &&
    approachBassMember === 0 &&
    goal !== undefined &&
    isTonic(goal) &&
    goalBassMember === 1
  );
}

/** Whether moving from one chord to the next is IV to I. */
export function isPlagalArrival(approach: Numeral, goal: Numeral): boolean {
  return approach.kind === "Diatonic" && approach.degree === 4 && isTonic(goal);
}

/** Whether moving from one chord to the next is V or V⁷ to vi, both in root position. */
export function isDeceptiveArrival(
  approach: Numeral,
  approachBassMember: number,
  goal: Numeral,
  goalBassMember = 0,
): boolean {
  return (
    approach.kind === "Diatonic" &&
    approach.degree === 5 &&
    approachBassMember === 0 &&
    goal.kind === "Diatonic" &&
    goal.degree === 6 &&
    goalBassMember === 0
  );
}

/** Whether moving from one chord to a half cadence's V in a minor key comes from iv⁶. */
export function isPhrygianApproach(
  approach: Numeral,
  approachBassMember: number,
  key: Key,
): boolean {
  return (
    key.mode === "Minor" &&
    approach.kind === "Diatonic" &&
    approach.degree === 4 &&
    approachBassMember === 1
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

/**
 * Whether an authentic cadence is perfect: V or V⁷ moving to I, both in root position, with the tonic in the melody over the I
 * (Kostka, Payne & Almén, p. 145). An authentic cadence from vii° is a leading-tone imperfect one, whatever its inversions (p. 147).
 */
export function isPerfect(
  approach: Numeral | undefined,
  approachBassMember: number,
  goalBassMember: number,
  hasTonicOnTop: boolean,
): boolean {
  return (
    approach?.kind === "Diatonic" &&
    approach.degree === 5 &&
    approachBassMember === 0 &&
    goalBassMember === 0 &&
    hasTonicOnTop
  );
}

/** Whether the highest note where the melody closes (see `cadenceSoprano.ts`) is the key's tonic. */
export function isTonicOnTop(
  highest: PitchClass | undefined,
  key: Key,
): boolean {
  return highest === pitchClassOf(key.tonic);
}

/**
 * How much of a cadence's definition the music is known to meet. An authentic cadence is a tonic triad after some form of V or vii°,
 * a half cadence ends on V, an evaded cadence reaches I⁶ from V, a plagal cadence I from IV, a deceptive cadence vi from V, and a Phrygian cadence V from iv⁶;
 * the chords' conditions are met wherever the cadence is proposed.
 * The definition also has a cadence end a phrase. Whether one does is a label the phrases give the cadence, not a condition of its standing:
 * a cadence the label names a likely phrase for meets its whole definition, and one with no such phrase has the fit given here.
 */
export function cadenceFit(kind: CadenceKind): number {
  return kind === "Authentic" ? 2 / 3 : 1 / 2;
}

export type CadenceKind =
  | "Authentic"
  | "Half"
  | "Evaded"
  | "Plagal"
  | "Deceptive"
  | "Phrygian";

/**
 * Whether a cadence is of the strongest kinds, the structural cadences that end important formal units: a perfect authentic cadence,
 * an imperfect authentic one in root position, or a half cadence (Kostka, Payne & Almén, p. 148).
 * The inverted and leading-tone imperfect authentic cadences are limited almost exclusively to less important interior cadences (p. 147),
 * and phrases almost always end with root-position V or V⁷ moving to root-position I, or with root-position V (Burstein & Straus, p. 112).
 */
export function isStructuralCadence(
  cadence: Readonly<{ cadence: CadenceKind; pattern: Pattern }>,
): boolean {
  if (cadence.cadence === "Half" || cadence.cadence === "Phrygian") return true;
  return (
    cadence.cadence === "Authentic" &&
    (cadence.pattern === perfectAuthenticCadence ||
      cadence.pattern === imperfectAuthenticCadence)
  );
}

/**
 * Whether a cadence's content is contrapuntal, a progression Caplin hears as prolonging the tonic rather than confirming it:
 * an authentic cadence whose V or I is inverted, or whose V is a leading-tone chord (Caplin, *Cadence*, pp. 142–143, the "contrapuntal cadence"),
 * a half cadence whose V arrives inverted (p. 23), or a plagal cadence, which cannot confirm a key (p. 24).
 * Kostka, Payne & Almén name each of these a cadence, but limit the inverted and leading-tone imperfect authentic cadences
 * almost exclusively to less important interior cadences (p. 147) and find a plagal cadence usually a tag after a perfect authentic one (p. 148),
 * and Burstein & Straus find that phrases almost always end with V in root position (p. 112).
 * `goalBassMember` is the chord member in the bass where the goal chord arrives, from 0 for the root.
 */
export function isContrapuntalCadence(
  cadence: Readonly<{ cadence: CadenceKind; pattern: Pattern }>,
  goalBassMember: number,
): boolean {
  switch (cadence.cadence) {
    case "Plagal":
      return true;
    case "Half":
    case "Phrygian":
      return goalBassMember !== 0;
    case "Authentic":
      return (
        cadence.pattern === invertedImperfectAuthenticCadence ||
        cadence.pattern === leadingToneImperfectAuthenticCadence
      );
    default:
      return false;
  }
}

/**
 * Whether a chord just before V shows a cadential progression under way: a pre-dominant, or the tonic six-four of a cadential six-four.
 * A pre-dominant is a chord whose principal function is to lead to the dominant (Caplin, *Cadence*, p. 23, n. 72):
 * ii and IV, as triads or seventh chords and in their minor forms (Kostka, Payne & Almén, pp. 99, 103; Burstein & Straus, p. 259),
 * the applied dominants of V, the augmented sixth chords, and the Neapolitan (Caplin, p. 23, n. 72).
 * A cadential six-four embellishes the dominant proper of a cadential progression (Caplin, p. 23).
 */
export function isCadentialApproach(
  chord: Chord,
  numeral: Numeral,
  bassMember: number,
): boolean {
  return isPreDominant(numeral) || isTonicSixFour(chord, numeral, bassMember);
}

/** Whether the numeral is a pre-dominant, a chord whose principal function is to lead to the dominant (see `isCadentialApproach`). */
export function isPreDominant(numeral: Numeral): boolean {
  switch (numeral.kind) {
    case "Diatonic":
    case "Borrowed":
      return numeral.degree === 2 || numeral.degree === 4;
    case "Applied":
      return numeral.degree === 5;
    case "Neapolitan":
    case "AugmentedSixth":
      return true;
    default:
      return false;
  }
}
