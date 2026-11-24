/** Where the music counts as settled for reevaluation: before the phrases heard to the latest cadence. */
import {
  type Hypothesis,
  isLive,
  type PhraseHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  everyOfKind,
  ofKinds,
  Revision,
} from "#state/harmonicAnalysis/engine/revision.ts";
import { phrase } from "#state/harmonicAnalysis/patterns/cadence.ts";

/**
 * The event before which the music is settled: the earliest start among the likely phrases, settled or not, that end at the latest cadence heard.
 * Before any phrase is heard to its cadence, nothing is settled.
 */
export function settledBefore(
  hypotheses: ReadonlyMap<string, Hypothesis>,
): number {
  const phrases =
    hypotheses instanceof Revision
      ? [
          ...ofKinds(hypotheses, ["Phrase"]).filter(isCadencedAndLive),
          ...latestSettled(hypotheses),
        ]
      : everyOfKind(hypotheses, "Phrase").filter(isCadencedAndLive);
  if (phrases.length === 0) return 0;
  const latestGoal = Math.max(...phrases.map((each) => each.goal));
  return Math.min(
    ...phrases
      .filter((each) => each.goal === latestGoal)
      .map((each) => each.start),
  );
}

function isCadencedAndLive(
  hypothesis: Hypothesis,
): hypothesis is PhraseHypothesis {
  return (
    hypothesis.kind === "Phrase" &&
    hypothesis.pattern === phrase &&
    isLive(hypothesis)
  );
}

/** The settled phrases heard to their cadence, not listed again, that have the latest goal among them. */
function latestSettled(hypotheses: Revision): readonly PhraseHypothesis[] {
  const byGoal = settledByGoal(hypotheses.everSettledOfKind("Phrase"));
  const found: PhraseHypothesis[] = [];
  for (const each of byGoal) {
    if (found.length > 0 && each.goal < (found[0] as PhraseHypothesis).goal)
      break;
    if (!hypotheses.isListed(each.id)) found.push(each);
  }
  return found;
}

type ByGoal = { count: number; phrases: PhraseHypothesis[] };

const byGoalBySettled = new WeakMap<readonly Hypothesis[], ByGoal>();

/**
 * The settled phrases heard to their cadence that were likely when they settled, from the latest goal back.
 * The list of settled phrases only grows, so the phrases settled since the last call are put in their places.
 */
function settledByGoal(
  settled: readonly Hypothesis[],
): readonly PhraseHypothesis[] {
  const known = byGoalBySettled.get(settled) ?? { count: 0, phrases: [] };
  byGoalBySettled.set(settled, known);
  for (const each of settled.slice(known.count)) {
    if (!isCadencedAndLive(each)) continue;
    const at = known.phrases.findIndex((other) => other.goal < each.goal);
    known.phrases.splice(at < 0 ? known.phrases.length : at, 0, each);
  }
  known.count = settled.length;
  return known.phrases;
}
