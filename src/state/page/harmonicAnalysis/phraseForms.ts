/**
 * The kinds of reading on the phrases row: phrases, the forms several phrases make together (a period, a phrase group),
 * the antecedent and consequent of a period, which name its phrases, and the parts within a phrase (a basic idea, a continuation).
 */
import {
  type Analysis,
  groundIdsAt,
  type Hypothesis,
  hypothesisOf,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  phrase,
  phraseBegun,
} from "#state/harmonicAnalysis/patterns/cadence.ts";
import {
  antecedent,
  consequent,
  periodPatterns,
  phraseGroup,
  phrasePair,
  phrasePairNotPeriod,
} from "#state/harmonicAnalysis/patterns/period.ts";
import {
  sentence,
  sentenceLikePhrase,
} from "#state/harmonicAnalysis/patterns/sentence.ts";

const PARTS_OF_A_PERIOD: readonly string[] = [antecedent.id, consequent.id];

const FORMS: readonly string[] = periodPatterns
  .map((pattern) => pattern.id)
  .filter((id) => !PARTS_OF_A_PERIOD.includes(id));

/** The forms that are not a period of any kind. */
const NOT_PERIODS: readonly string[] = [
  phrasePair.id,
  phrasePairNotPeriod.id,
  phraseGroup.id,
];

/** The readings that name one whole phrase, as a phrase does, or a sentence or a period's antecedent more exactly. */
const WHOLE_PHRASES: readonly string[] = [
  phrase.id,
  phraseBegun.id,
  sentence.id,
  sentenceLikePhrase.id,
  ...PARTS_OF_A_PERIOD,
];

/** Whether a reading is a form that several phrases make together, such as a period or a phrase group. */
export function isForm(hypothesis: Hypothesis): boolean {
  return FORMS.includes(hypothesis.pattern?.id ?? "");
}

/** Whether a reading is the antecedent or the consequent of a period. */
export function isPartOfPeriod(hypothesis: Hypothesis): boolean {
  return PARTS_OF_A_PERIOD.includes(hypothesis.pattern?.id ?? "");
}

/** Whether a reading of the phrases row names one whole phrase. */
export function isWholePhrase(hypothesis: Hypothesis): boolean {
  return WHOLE_PHRASES.includes(hypothesis.pattern?.id ?? "");
}

/** The phrases a form takes in, through the forms it is made of, as a double period takes in the phrases of its two periods. */
export function phraseIdsOf(
  analysis: Analysis,
  eventIndex: number,
  id: string,
): readonly string[] {
  return groundIdsAt(analysis, eventIndex, id).flatMap((ground) => {
    const hypothesis = hypothesisOf(analysis, ground);
    if (hypothesis?.layer !== "Phrase") return [];
    return isForm(hypothesis)
      ? phraseIdsOf(analysis, eventIndex, ground)
      : [ground];
  });
}

/**
 * The order in which forms equally likely come: a period of any kind before a phrase group or a pair that is not a period, then those of fewer phrases.
 * A passage is checked for a period form before it is called a phrase group (Kostka, Payne & Almén, p. 160), and the first pair of a double period is usually no period itself (p. 158).
 * A period is two phrases (p. 154), so among periods the one of fewer phrases lies closest to the phrases.
 */
export function formOrderOf(
  analysis: Analysis,
  eventIndex: number,
  hypothesis: Hypothesis,
): readonly number[] {
  return [
    NOT_PERIODS.includes(hypothesis.pattern?.id ?? "") ? 1 : 0,
    new Set(phraseIdsOf(analysis, eventIndex, hypothesis.id)).size,
  ];
}
