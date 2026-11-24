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

/**
 * Whether a hypothesis that is no longer live was still followed at the event: whether it was live there or later, in a snapshot up to the one read.
 * A hypothesis dropped while still open has no end, so this bounds its span at the last event at which it was live.
 */
export function wasFollowedAt(
  snapshots: readonly Pick<Snapshot, "hypotheses">[],
  upTo: number,
): Offering["hasReached"] {
  return (hypothesis, event) => {
    for (let at = Math.min(upTo, snapshots.length - 1); at >= event; at--) {
      const then = snapshots[at]?.hypotheses.get(hypothesis.id);
      if (then !== undefined && isLive(then)) return true;
    }
    return false;
  };
}
