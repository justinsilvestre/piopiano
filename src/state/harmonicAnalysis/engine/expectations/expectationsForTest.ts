/** Short passages and lookups for tests of what the engine's hypotheses lead a listener to expect. */

import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import type { Reaches } from "#state/harmonicAnalysis/engine/expectations/answerReach.ts";
import type {
  Expectation,
  Outcome,
} from "#state/harmonicAnalysis/engine/expectations/expectation.ts";
import type { TestEvent } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

/**
 * A passage of chords in half notes, each given from its highest note down, with the lowest in the left hand.
 * Notes are numbered from 0 in the order they begin, the higher first within a chord.
 */
export function chordsOf(
  rows: readonly (readonly string[])[],
): readonly TestEvent[] {
  return rows.map((names, index) => ({
    at: index / 2,
    notes: names.map((name, voice) => ({
      name,
      length: 0.5,
      hand: voice === names.length - 1 ? ("LeftHand" as const) : undefined,
    })),
  }));
}

/** How late each note may be answered, as the expectations after the snapshot's event were worked out with. */
export function reachesAt(snapshot: Snapshot): Reaches {
  return snapshot.reaches;
}

export function expectationAt(
  snapshots: readonly Snapshot[],
  eventIndex: number,
  id: string,
): Expectation | undefined {
  return snapshots[eventIndex]?.expectations.get(id);
}

/** The outcomes of the answers the expectation has after the event, in order. */
export function outcomesAt(
  snapshots: readonly Snapshot[],
  eventIndex: number,
  id: string,
): readonly Outcome[] | undefined {
  return expectationAt(snapshots, eventIndex, id)?.answers.map(
    (answer) => answer.outcome,
  );
}
