/** What every derived hypothesis needs: its status from the hypotheses it rests on, and closing those no longer found. */

import type {
  Hypothesis,
  Status,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { noLongerGiven } from "#state/harmonicAnalysis/engine/rebuilding.ts";

/** The hypotheses found now, with every earlier one of the same sort that is no longer found, closed. */
export function withLost<Derived extends Hypothesis>(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  found: ReadonlyMap<string, Derived>,
  isOfSort: (hypothesis: Hypothesis) => hypothesis is Derived,
): readonly Derived[] {
  const lost = [...hypotheses.values()].flatMap((each) =>
    isOfSort(each) && !found.has(each.id) && isLive(each)
      ? [{ ...each, status: "Closed" as const, reasons: [noLongerGiven] }]
      : [],
  );
  return [...found.values(), ...lost];
}

/** Open while the last of the hypotheses is open, and ended once it has ended. */
export function statusAfter(last: Hypothesis): Status {
  return last.status === "Open" ? "Open" : "Ended";
}
