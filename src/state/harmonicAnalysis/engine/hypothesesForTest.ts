/** Hypotheses written out for tests of the engine's bookkeeping, where only their ids, spans, statuses, and supports matter. */

import type { KeyHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { majorKey } from "#state/harmonicAnalysis/patterns/key.ts";

/** A hypothesis of C major with the given id and span, resting on the given ids. */
export function keyForTest(
  id: string,
  [start, end]: readonly [number, number | undefined],
  restsOn: readonly string[] = [],
): KeyHypothesis {
  return {
    kind: "Key",
    id,
    layer: "Key",
    label: "C",
    claim: "In C major.",
    pattern: majorKey,
    start,
    end,
    status: end === undefined ? "Open" : "Ended",
    support: 1,
    restsOn,
    reasons: [],
    key: { tonic: { letter: "C", alter: 0 }, mode: "Major" },
    confirmedBy: undefined,
  };
}
