/**
 * The keys the key layer hears at a place, as they stand at the latest event: the key hypotheses whose spans cover it,
 * and the key the best path of keys takes there. A key the key search finds later and dates back to the place counts there.
 */
import type { Segment } from "#state/harmonicAnalysis/analysis.ts";
import {
  covers,
  type Hypothesis,
  type KeyHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { meeting, Revision } from "#state/harmonicAnalysis/engine/revision.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";

/** The key hypotheses, settled or not, whose spans cover the event, looked up by place. */
export function keysCovering(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  event: number,
): readonly KeyHypothesis[] {
  return meeting(hypotheses, ["Key"], event, event).filter(
    (each): each is KeyHypothesis => each.kind === "Key" && covers(each, event),
  );
}

/**
 * The key hypotheses, settled or not, whose spans cover an event, as `keysCovering` finds them,
 * with the listed keys put in first-set order once for every event asked about.
 */
export function keysCoveringFinder(
  hypotheses: ReadonlyMap<string, Hypothesis>,
): (event: number) => readonly KeyHypothesis[] {
  if (!(hypotheses instanceof Revision))
    return (event) => keysCovering(hypotheses, event);
  const listed = hypotheses.inFirstSetOrder(hypotheses.ofKind("Key"));
  return (event) => {
    const isCovering = (each: Hypothesis): each is KeyHypothesis =>
      each.kind === "Key" && covers(each, event);
    return hypotheses.mergedInFirstSetOrder(
      listed.filter(isCovering),
      hypotheses
        .inFirstSetOrder(hypotheses.settledMeeting("Key", event, event))
        .filter(isCovering),
    );
  };
}

/** The key the best path of keys takes at the event, if it reaches the event. */
export function keyOnPathAt(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  keyPath: readonly Segment[],
  event: number,
): Key | undefined {
  const segment = keyPath.find((each) => each.from <= event && event < each.to);
  const found = hypotheses.get(segment?.id ?? "");
  return found?.kind === "Key" ? found.key : undefined;
}
