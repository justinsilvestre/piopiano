/**
 * "Offered" corrected for spans the engine never brought up to date. A hypothesis counts as offering its reading while it is live,
 * or while it is an unlikely chord the engine still follows through the notes heard. Any other hypothesis that is no longer live keeps the span
 * it had when it was last weighed, which may still run on into later music. It counts as having held its reading at an event only if it was live
 * or followed when that event was heard, or just before.
 */
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  type Hypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { Offering } from "./reading-standing.ts";

/**
 * Whether the engine follows the unlikely hypothesis through the notes heard: a chord still sounding.
 * This restates the engine's own rule for which unlikely chords it keeps up to date, and has to change with it.
 */
export function isFollowed(hypothesis: Hypothesis): boolean {
  return (
    hypothesis.kind === "Chord" &&
    hypothesis.status === "Unlikely" &&
    hypothesis.end === undefined
  );
}

/** The corrected offering, given every snapshot of the passage, one per event. */
export function followedOffering(
  snapshots: readonly Pick<Snapshot, "hypotheses">[],
): Offering {
  const isOffered = (hypothesis: Hypothesis) =>
    isLive(hypothesis) || isFollowed(hypothesis);
  return {
    isOffered,
    hasReached: (hypothesis, event) =>
      [event - 1, event].some((at) => {
        const then = snapshots[at]?.hypotheses.get(hypothesis.id);
        return then !== undefined && isOffered(then) && then.start <= event;
      }),
  };
}
