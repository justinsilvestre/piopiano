/**
 * The forms of phrases named as Kostka, Payne & Almén name them in Tonal Harmony (2023), chapter 10, wherever the analysis page shows them.
 * The analysis names some forms as Burstein does; a form the textbook has no name for is named by what it holds.
 */
import type { Hypothesis } from "#state/harmonicAnalysis/analysis.ts";

/** The name the page gives each form of phrase whose name in the analysis differs from the textbook's, by the id of its pattern. */
const PHRASE_FORM_NAMES: Readonly<Record<string, string>> = {
  /** Two successive phrases, each with its own cadence, before their cadences show what form they make; the textbook has no name for this. */
  "phrase-pair": "Pair of phrases",
  /** Phrases that belong together without forming a period, typically because the last cadence is not the strongest (p. 160). */
  "phrase-pair-not-period": "Phrase group",
  /** The two phrases of a period (pp. 154, 164). */
  antecedent: "Antecedent phrase",
  consequent: "Consequent phrase",
  /** The idea a sentence begins with, and the idea with its repetition or variation (pp. 160–161). */
  "basic-idea": "Initial idea",
  presentation: "Initial idea and its variant",
  /** What follows them, driving on to the cadence (p. 162). */
  continuation: "Second half of the sentence",
  /** Motives of the second half repeated, as it may use motives from the initial idea (p. 162); the textbook has no name for it. */
  fragmentation: "Repeated motive",
  /** A phrase whose initial idea is followed by a contrasting one rather than by its variant, unlike a sentence (p. 160). */
  "sentence-like-phrase": "Phrase with a contrasting idea",
  /** The last note of one phrase serving as the first of the next (p. 152). */
  "phrase-overlap": "Elision",
};

/** Words of the analysis's sentences about phrases, and the textbook's words for them, the longer first. */
const CLAIM_WORDS: readonly (readonly [string, string])[] = [
  ["phrase pair that is not a period", "phrase group"],
  ["phrase pair", "pair of phrases"],
  ["a basic idea", "an initial idea"],
  ["basic idea", "initial idea"],
];

/** The reading of a form of phrase as the page shows it, with the textbook's name in its label, its sentence and its pattern. Any other reading is given back as it is. */
export function phraseFormNamed(hypothesis: Hypothesis): Hypothesis {
  const { pattern } = hypothesis;
  const name = pattern && PHRASE_FORM_NAMES[pattern.id];
  if (pattern === undefined || name === undefined) return hypothesis;
  const known = namedKept.get(hypothesis);
  if (known !== undefined) return known;
  const named = {
    ...hypothesis,
    label: hypothesis.label === pattern.name ? name : hypothesis.label,
    claim: CLAIM_WORDS.reduce(
      (claim, [words, textbook]) => claim.replaceAll(words, textbook),
      hypothesis.claim,
    ),
    pattern: { ...pattern, name },
  };
  namedKept.set(hypothesis, named);
  return named;
}

/** The readings named so far, so that a bar is drawn again only when its reading changes. */
const namedKept = new WeakMap<Hypothesis, Hypothesis>();
