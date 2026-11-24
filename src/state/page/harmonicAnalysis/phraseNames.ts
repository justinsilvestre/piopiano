/**
 * The forms of phrases named as Kostka, Payne & Almén name them in Tonal Harmony (2023), chapter 10, wherever the analysis page shows them.
 * The analysis names some forms as Burstein does; a form the textbook has no name for is named by what it holds.
 */
import type { Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import { phraseBegun } from "#state/harmonicAnalysis/patterns/cadence.ts";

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

/**
 * What each form of several phrases is, in plain words, by the id of its pattern, given how many phrases it holds in words.
 * The textbook calls a period's two phrases a question and its answer (p. 154), and its name for each form stays on the bar and in the definition.
 */
const PLAIN_CLAIMS: Readonly<Record<string, (count: string) => string>> = {
  "phrase-pair": () =>
    "Two phrases in a row, each ending with a cadence of its own.",
  period: () =>
    "Two phrases heard as a question and its answer: the second ends with a stronger cadence than the first.",
  "phrase-pair-not-period": () =>
    "Two phrases heard together, but not as a question and its answer: the second does not end with a stronger cadence.",
  "phrase-group": (count) =>
    `${count} phrases heard together, but not as a period: the last does not end with the strongest cadence.`,
  "double-period": () =>
    "Four phrases heard as two pairs, a question and its answer, the second pair ending with the stronger cadence.",
  "three-phrase-period": () =>
    "Three phrases heard as one period: their cadences make two questions and an answer, or a question and two answers.",
};

/** The analysis's sentence for a form of several phrases, which only repeats the form's name, with the number of phrases first. */
const NAME_ONLY_CLAIM = /^(\w+) phrases heard (?:together )?as an? [^:]*\.$/;

const COUNT_WORDS: Readonly<Record<string, string>> = {
  "2": "Two",
  "3": "Three",
  "4": "Four",
  "5": "Five",
  "6": "Six",
};

/**
 * The reading of a form of phrase as the page shows it, with the textbook's name in its label, its sentence, its definition and its pattern,
 * and a sentence that only repeats the form's name replaced by what the form is. A phrase still under way at the end of the music
 * says that the music ended before a cadence closed it. Any other reading is given back as it is.
 */
export function phraseFormNamed(
  hypothesis: Hypothesis,
  isAtEnd = false,
): Hypothesis {
  const { pattern } = hypothesis;
  if (pattern === undefined) return hypothesis;
  if (isAtEnd && pattern.id === phraseBegun.id)
    return endedKept(hypothesis, PHRASE_ENDED_CLAIM);
  const name = PHRASE_FORM_NAMES[pattern.id];
  const plain = plainClaimOf(hypothesis.claim, pattern.id);
  if (name === undefined && plain === undefined) return hypothesis;
  const known = namedKept.get(hypothesis);
  if (known !== undefined) return known;
  const named = {
    ...hypothesis,
    label:
      name !== undefined && hypothesis.label === pattern.name
        ? name
        : hypothesis.label,
    claim: plain ?? inTextbookWords(hypothesis.claim),
    pattern: {
      ...pattern,
      name: name ?? pattern.name,
      definition: inTextbookWords(pattern.definition),
    },
  };
  namedKept.set(hypothesis, named);
  return named;
}

function plainClaimOf(claim: string, patternId: string): string | undefined {
  const count = NAME_ONLY_CLAIM.exec(claim)?.[1];
  const plain = PLAIN_CLAIMS[patternId];
  return count === undefined || plain === undefined
    ? undefined
    : plain(COUNT_WORDS[count] ?? count);
}

function inTextbookWords(sentence: string): string {
  return CLAIM_WORDS.reduce(
    (each, [words, textbook]) =>
      each
        .replaceAll(words, textbook)
        .replaceAll(capitalized(words), capitalized(textbook)),
    sentence,
  );
}

function capitalized(words: string): string {
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The readings named so far, so that a bar is drawn again only when its reading changes. */
const namedKept = new WeakMap<Hypothesis, Hypothesis>();

const PHRASE_ENDED_NAME = "Phrase ending with the music";
const PHRASE_ENDED_CLAIM =
  "A phrase begins here and goes on to the end of the music. No cadence was heard to close it.";

/** The reading with the sentence given and its pattern named as ending with the music, the same each time it is asked for, so that its bar is drawn again only when its reading changes. */
function endedKept(hypothesis: Hypothesis, claim: string): Hypothesis {
  const known = endedNamed.get(hypothesis);
  if (known !== undefined) return known;
  const named = {
    ...hypothesis,
    claim,
    ...(hypothesis.pattern === undefined
      ? {}
      : { pattern: { ...hypothesis.pattern, name: PHRASE_ENDED_NAME } }),
  };
  endedNamed.set(hypothesis, named);
  return named;
}

const endedNamed = new WeakMap<Hypothesis, Hypothesis>();
