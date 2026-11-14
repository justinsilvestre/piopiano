/** Sentences and the phrase layouts like them, which are told apart by what follows a phrase's opening idea. */
import {
  burstein,
  kostka,
  type Pattern,
} from "#state/harmonicAnalysis/patterns/pattern.ts";

export const basicIdea: Pattern = {
  id: "basic-idea",
  name: "Basic idea",
  layer: "Phrase",
  definition:
    "The melodic segment that begins a sentence and is repeated in its presentation, exactly or varied by transposition, elaboration or new harmony.",
  citation: burstein(469),
  variants: [
    {
      text: "Kostka speaks of a musical idea of any length, one, two or four measures, so that sentences of four, eight or sixteen measures share the same layout.",
      citation: kostka(162),
    },
  ],
  presupposes: ["phrase"],
};

export const presentation: Pattern = {
  id: "presentation",
  name: "Presentation",
  layer: "Phrase",
  definition:
    "The opening part of a sentence, made of the basic idea and its repetition.",
  citation: burstein(469),
  presupposes: ["basic-idea"],
};

export const continuation: Pattern = {
  id: "continuation",
  name: "Continuation",
  layer: "Phrase",
  definition:
    "The closing part of a sentence, where a growing sense of momentum leads to the cadence.",
  citation: burstein(469),
  presupposes: ["presentation"],
};

export const fragmentation: Pattern = {
  id: "fragmentation",
  name: "Fragmentation",
  layer: "Phrase",
  definition:
    "A part of the basic idea, or a new idea, repeated exactly or in sequence, as a sentence's continuation often does.",
  citation: burstein(469),
  presupposes: ["continuation"],
};

export const sentence: Pattern = {
  id: "sentence",
  name: "Sentence",
  layer: "Phrase",
  definition:
    "A phrase that opens with a presentation, a basic idea and its repetition, followed by a continuation that leads with growing momentum to the cadence.",
  citation: burstein(469),
  variants: [
    {
      text: "Kostka describes a musical idea followed at once by its repetition or a variation of it, then a motion to a cadence, typically within one phrase but not always.",
      citation: kostka(160),
    },
  ],
  presupposes: ["phrase", "presentation", "continuation"],
};

export const sentenceLikePhrase: Pattern = {
  id: "sentence-like-phrase",
  name: "Sentence-like phrase",
  layer: "Phrase",
  definition:
    "A phrase whose basic idea is followed by a new, contrasting idea rather than by its repetition, then by an active passage leading to the cadence.",
  citation: burstein(477),
  presupposes: ["phrase", "basic-idea"],
};

export const phraseOverlap: Pattern = {
  id: "phrase-overlap",
  name: "Phrase overlap",
  layer: "Phrase",
  definition:
    "The last measure of one phrase is also the first measure of the next.",
  citation: burstein(476),
  variants: [
    {
      text: "Kostka calls it an elision and counts a single shared note: the last note of one phrase is the first of the next.",
      citation: kostka(152),
    },
  ],
  presupposes: ["phrase"],
};

export const sentencePatterns: readonly Pattern[] = [
  basicIdea,
  presentation,
  continuation,
  fragmentation,
  sentence,
  sentenceLikePhrase,
  phraseOverlap,
];
