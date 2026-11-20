/** General rules about phrases, sentences and periods. */
import type { GeneralRule } from "#state/harmonicAnalysis/patterns/generalRule.ts";
import { burstein, kostka } from "#state/harmonicAnalysis/patterns/pattern.ts";

export const unstableEndingAnsweredByStronger: GeneralRule = {
  id: "unstable-ending-answered-by-stronger",
  statement:
    "A phrase that ends with a half cadence or an imperfect authentic cadence is typically answered by a phrase that ends with a perfect authentic cadence.",
  citation: burstein(483),
  patternIds: [
    "phrase-pair",
    "half-cadence",
    "imperfect-authentic-cadence",
    "perfect-authentic-cadence",
  ],
  kind: "Succession",
  strength: "Usually",
};

export const phraseRules: readonly GeneralRule[] = [
  unstableEndingAnsweredByStronger,
  {
    id: "phrase-grows-active-toward-cadence",
    statement:
      "A phrase typically begins in a stable way, and its second half grows more active as it leads to the cadence.",
    citation: burstein(469),
    patternIds: ["phrase", "sentence"],
    kind: "Placement",
  },
  {
    id: "sentence-proportions",
    statement:
      "A sentence is typically eight measures: a four-measure presentation of a two-measure basic idea and its repetition, then a four-measure continuation. Sentences half or twice as long keep the same proportions.",
    citation: burstein(469),
    patternIds: ["sentence", "presentation", "basic-idea"],
    kind: "Frequency",
  },
  {
    id: "presentation-embellishes-tonic",
    statement: "The presentation usually embellishes the tonic in a plain way.",
    citation: burstein(469),
    patternIds: ["presentation", "tonic-function"],
    kind: "Placement",
  },
  {
    id: "continuation-quickens",
    statement:
      "In the continuation the pace usually quickens, often with faster rhythms, more frequent changes of harmony and fragmentation.",
    citation: burstein(469),
    patternIds: ["continuation", "fragmentation"],
    kind: "Placement",
  },
  {
    id: "transposed-basic-idea-on-v",
    statement:
      "Where the repetition of a basic idea is transposed, the idea is often harmonized with I and its repetition with V; in many other cases an idea on I–V is answered by its repetition on V–I.",
    citation: burstein(471),
    patternIds: ["basic-idea", "tonic-function", "dominant-function"],
    kind: "CoOccurrence",
  },
  {
    id: "sentence-length-changes",
    statement:
      "A sentence's proportions may be altered by compressing or expanding a segment, as by repeating a measure or inserting a melodic figure.",
    citation: burstein(474),
    patternIds: ["sentence"],
    kind: "Placement",
  },
  {
    id: "phrase-overlap-anywhere",
    statement: "A phrase overlap can end a sentence or any other phrase.",
    citation: burstein(476),
    patternIds: ["phrase-overlap"],
    kind: "Placement",
  },
  {
    id: "antecedent-usually-half-cadence",
    statement:
      "The antecedent of a period typically ends with a half cadence, and the consequent with a perfect authentic cadence.",
    citation: burstein(483),
    patternIds: ["antecedent", "consequent", "half-cadence"],
    kind: "Succession",
  },
  {
    id: "parallel-period-most-common",
    statement: "The parallel period is by far the most common kind.",
    citation: burstein(484),
    patternIds: ["parallel-period"],
    kind: "Frequency",
  },
  {
    id: "sequential-period-mirrors-harmony",
    statement:
      "In a sequential period the antecedent often starts on I and ends unstably, while the consequent starts on another chord and ends with a perfect authentic cadence.",
    citation: burstein(485),
    patternIds: ["sequential-period"],
    kind: "Succession",
  },
  {
    id: "phrase-pair-equal-lengths",
    statement:
      "The two phrases of a pair are typically the same length, about four or eight measures each; where one is expanded, it is usually the second.",
    citation: burstein(488),
    patternIds: ["phrase-pair", "period"],
    kind: "Frequency",
  },
  {
    id: "sentences-within-phrase-pairs",
    statement:
      "Either phrase of a period or other phrase pair may be a sentence.",
    citation: burstein(488),
    patternIds: ["sentence", "phrase-pair"],
    kind: "CoOccurrence",
  },
  {
    id: "repeating-antecedent-or-consequent",
    statement:
      "Repeating the antecedent or the consequent is a common way to expand a period into three phrases.",
    citation: kostka(157),
    patternIds: ["three-phrase-period"],
    kind: "Frequency",
  },
  {
    id: "structural-cadences-tell-forms-apart",
    statement:
      "A sentence often has one structural cadence, a period at least two and a double period four or more; a repeat of the opening right after it points to a sentence, and one halfway through to a parallel period.",
    citation: kostka(165),
    patternIds: ["sentence", "period", "double-period"],
    kind: "Frequency",
  },
];
