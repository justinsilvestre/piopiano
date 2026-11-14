/** Phrase pairs and periods, which are told apart by the cadences that end their two phrases. */
import {
  burstein,
  kostka,
  type Pattern,
} from "#state/harmonicAnalysis/patterns/pattern.ts";

export const phrasePair: Pattern = {
  id: "phrase-pair",
  name: "Phrase pair",
  layer: "Phrase",
  definition: "Two successive phrases, each ending with its own cadence.",
  citation: burstein(482),
  presupposes: ["phrase"],
};

export const period: Pattern = {
  id: "period",
  name: "Period",
  layer: "Phrase",
  definition:
    "A phrase pair whose first phrase ends with an unstable cadence, a half or imperfect authentic cadence, and whose second ends with a perfect authentic cadence, in the original key or in a new one.",
  citation: burstein(482),
  variants: [
    {
      text: "Kostka asks only that the second cadence be stronger than the first: a half cadence may be answered by an imperfect authentic cadence as well as a perfect one. Two identical phrases form a repeated phrase, not a period.",
      citation: kostka(155),
    },
  ],
  presupposes: ["phrase-pair", "perfect-authentic-cadence"],
};

export const antecedent: Pattern = {
  id: "antecedent",
  name: "Antecedent",
  layer: "Phrase",
  definition:
    "The first phrase of a period, which leads to its unstable cadence.",
  citation: burstein(483),
  presupposes: ["period"],
};

export const consequent: Pattern = {
  id: "consequent",
  name: "Consequent",
  layer: "Phrase",
  definition:
    "The second phrase of a period, which leads to its perfect authentic cadence.",
  citation: burstein(483),
  presupposes: ["period"],
};

export const parallelPeriod: Pattern = {
  id: "parallel-period",
  name: "Parallel period",
  layer: "Phrase",
  definition:
    "A period whose two phrases begin identically or nearly so, with the same notes and harmonies.",
  citation: burstein(484),
  variants: [
    {
      text: "Kostka counts any similar opening, even one embellished or transposed, so that his parallel period also takes in Burstein's sequential period.",
      citation: kostka(156),
    },
  ],
  presupposes: ["period"],
};

export const sequentialPeriod: Pattern = {
  id: "sequential-period",
  name: "Sequential period",
  layer: "Phrase",
  definition:
    "A period whose consequent begins with the antecedent's opening melody transposed and set with different harmonies.",
  citation: burstein(485),
  presupposes: ["period"],
};

export const contrastingPeriod: Pattern = {
  id: "contrasting-period",
  name: "Contrasting period",
  layer: "Phrase",
  definition: "A period whose two phrases begin very differently.",
  citation: burstein(486),
  presupposes: ["period"],
};

export const phrasePairNotPeriod: Pattern = {
  id: "phrase-pair-not-period",
  name: "Phrase pair that is not a period",
  layer: "Phrase",
  definition:
    "A phrase pair whose first phrase ends with a perfect authentic cadence, or whose second ends with a half cadence, or both, so that it lacks a period's question and answer.",
  citation: burstein(487),
  presupposes: ["phrase-pair"],
};

export const doublePeriod: Pattern = {
  id: "double-period",
  name: "Double period",
  layer: "Phrase",
  definition:
    "Typically four phrases in two pairs, where the cadence ending the second pair is stronger than the one ending the first. The first pair does not usually form a period by itself.",
  citation: kostka(158),
  presupposes: ["phrase"],
};

export const threePhrasePeriod: Pattern = {
  id: "three-phrase-period",
  name: "Three-phrase period",
  layer: "Phrase",
  definition:
    "A period of three different phrases, with two antecedents and one consequent or one antecedent and two consequents, as the cadences show.",
  citation: kostka(157),
  presupposes: ["phrase"],
};

export const phraseGroup: Pattern = {
  id: "phrase-group",
  name: "Phrase group",
  layer: "Phrase",
  definition:
    "Several phrases that clearly belong together but form neither a period nor a double period, typically because the last cadence is not the strongest.",
  citation: kostka(160),
  presupposes: ["phrase"],
};

export const periodPatterns: readonly Pattern[] = [
  phrasePair,
  period,
  antecedent,
  consequent,
  parallelPeriod,
  sequentialPeriod,
  contrastingPeriod,
  phrasePairNotPeriod,
  doublePeriod,
  threePhrasePeriod,
  phraseGroup,
];

/** The cadence that ends a phrase, as far as a phrase pair depends on it. */
export type PhraseEnding =
  | "Half"
  | "ImperfectAuthentic"
  | "PerfectAuthentic"
  | "Other";

/**
 * What the cadences ending two successive phrases make of them: a period, a pair that is not one,
 * or, for the layouts Burstein leaves unnamed such as two half cadences, just a phrase pair.
 */
export function phrasePairOf(
  first: PhraseEnding,
  second: PhraseEnding,
): Pattern {
  if (first === "PerfectAuthentic" || second === "Half")
    return phrasePairNotPeriod;
  const isUnstable = first === "Half" || first === "ImperfectAuthentic";
  return isUnstable && second === "PerfectAuthentic" ? period : phrasePair;
}
