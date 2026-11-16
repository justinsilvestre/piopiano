/** What an analysis holds after a given event: each hypothesis proposed so far, with its span, its standing, and how likely it is next to its rivals. */
import { compare } from "#core/compare.ts";
import type {
  Analysis,
  Hypothesis,
  Revision,
  Span,
  Standing,
} from "#state/harmonicAnalysis/analysis.ts";
import { stepAt, stepsUpTo } from "#state/harmonicAnalysis/beliefSteps.ts";

export type Belief = Readonly<{
  hypothesis: Hypothesis;
  span: Span;
  standing: Standing;
  /**
   * How likely the hypothesis is next to its rivals, from 0 to 1: a measure for comparing hypotheses, not a probability.
   * It is what the analysis works out at each event, where it does, and otherwise the sum of the weights of the hypothesis's evidence so far.
   */
  likelihood: number;
  /** How far the best path through the hypothesis falls behind the best path of its layer, where the analysis ranks the hypothesis. */
  shortfall: number | undefined;
  /** The share of its pattern's defining conditions that the notes meet, from 0 to 1, where the analysis works it out. */
  fit: number | undefined;
  /** The index of the event at which the hypothesis was proposed. */
  emergedAt: number;
}>;

/** One revision of an event, with the likelihood of its hypothesis before and after it. */
export type Change = Readonly<{
  eventIndex: number;
  revision: Revision;
  hypothesis: Hypothesis;
  before: number;
  after: number;
  /** The hypothesis's span once the revision is made. */
  span: Span;
}>;

/** The hypotheses proposed up to and including the given event, in the order they were proposed. */
export function beliefsAt(
  analysis: Analysis,
  eventIndex: number,
): readonly Belief[] {
  return stepAt(analysis, eventIndex).beliefs;
}

/** The hypotheses live after the given event, from the likeliest down. */
export function liveBeliefsAt(
  analysis: Analysis,
  eventIndex: number,
): readonly Belief[] {
  return beliefsAt(analysis, eventIndex)
    .filter((belief) => belief.standing === "Live")
    .sort(compareByLikelihood);
}

/**
 * Orders beliefs from the likeliest down. Two hypotheses the analysis ranks come by how far each falls behind the best path of its layer,
 * since a hypothesis that has only just begun counts as fully likely however far behind it is. Any other two come by likelihood.
 * Of two that are equally likely, a ranked hypothesis comes before one that only follows what it rests on, as a key before a tonicization in it,
 * and otherwise the one that fits its pattern better comes first.
 */
export function compareByLikelihood(first: Belief, second: Belief): number {
  const areBothRanked =
    first.shortfall !== undefined && second.shortfall !== undefined;
  const keyOf = (belief: Belief) => [
    areBothRanked ? (belief.shortfall ?? 0) : 0,
    -belief.likelihood,
    belief.shortfall === undefined ? 1 : 0,
    -(belief.fit ?? 0),
  ];
  return compare(keyOf(first), keyOf(second));
}

/** The belief in one hypothesis after the given event, if it has been proposed by then. */
export function beliefIn(
  analysis: Analysis,
  hypothesisId: string,
  eventIndex: number,
): Belief | undefined {
  return stepAt(analysis, eventIndex).beliefOf.get(hypothesisId);
}

/** The revisions made at the given event, in order. */
export function changesAt(
  analysis: Analysis,
  eventIndex: number,
): readonly Change[] {
  return eventIndex < analysis.events.length
    ? stepAt(analysis, eventIndex).changes
    : [];
}

/** Every revision of one hypothesis up to and including the given event, oldest first. */
export function historyOf(
  analysis: Analysis,
  hypothesisId: string,
  eventIndex: number,
): readonly Change[] {
  return stepsUpTo(analysis, eventIndex)
    .flatMap((step) => step.changes)
    .filter((change) => change.hypothesis.id === hypothesisId);
}

/** The time up to which the passage has been heard at an event: the onset of the next event, or the end of the passage. */
export function heardUntil(analysis: Analysis, eventIndex: number): number {
  return analysis.events[eventIndex + 1]?.onset ?? analysis.length;
}

/** The span with a definite end: its own, or the given time if it is still going on. */
export function spanUntil(
  span: Span,
  time: number,
): Readonly<{ start: number; end: number }> {
  return { start: span.start, end: span.end ?? time };
}
