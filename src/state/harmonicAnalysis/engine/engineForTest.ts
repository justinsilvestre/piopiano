/** Runs of the engine on short passages written out for tests, and lookups into them. */
import type { ChangeKind } from "#state/harmonicAnalysis/engine/changes.ts";
import {
  analyse,
  type Snapshot,
} from "#state/harmonicAnalysis/engine/engine.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  stepsOf,
  type TestEvent,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

export const snapshotsOf = (events: readonly TestEvent[]) =>
  analyse(observe(stepsOf(events)));

export function hypothesisAt(
  snapshots: readonly Snapshot[],
  eventIndex: number,
  id: string,
): Hypothesis | undefined {
  return snapshots[eventIndex]?.hypotheses.get(id);
}

/** The kinds of change the event made to the hypothesis. */
export function changesAt(
  snapshots: readonly Snapshot[],
  eventIndex: number,
  id: string,
): readonly ChangeKind[] {
  return (snapshots[eventIndex]?.changes ?? [])
    .filter((change) => change.hypothesisId === id)
    .map((change) => change.kind);
}

/** Everything a snapshot holds, as text, so that two runs can be compared. */
export function summaryOf(snapshot: Snapshot | undefined): string {
  return JSON.stringify({
    hypotheses: [...(snapshot?.hypotheses.values() ?? [])]
      .map((hypothesis) => JSON.stringify(hypothesis))
      .sort(),
    changes: snapshot?.changes ?? [],
  });
}
