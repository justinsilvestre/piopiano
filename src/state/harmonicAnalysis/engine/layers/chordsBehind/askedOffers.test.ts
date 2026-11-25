import { describe, expect, it } from "vitest";
import type { Segment } from "#state/harmonicAnalysis/analysis.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import type { ChordHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { offersAsker } from "#state/harmonicAnalysis/engine/layers/chordsBehind/askedOffers.ts";
import type { BehindRule } from "#state/harmonicAnalysis/engine/layers/chordsBehind/chordsBehind.ts";
import type { TestEvent } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

/** C, F, G and C in the bass, a measure each. */
const passage: readonly TestEvent[] = ["C", "F", "G", "C"].map((root, at) => ({
  at,
  notes: [{ name: `${root}3`, length: 1, hand: "LeftHand" }],
}));

const C_MAJOR = { tonic: { letter: "C", alter: 0 }, mode: "Major" } as const;

const rule: BehindRule = {
  name: "test",
  offerOf: () => undefined,
  endOf: () => undefined,
};

const pathOf = (secondChord: string): readonly Segment[] => [
  { id: "leader", from: 0, to: 1 },
  { id: secondChord, from: 1, to: 4 },
];

/** How many times the rule is asked at the last event about a chord of the first measure, ending where given, once asked at the event before. */
function timesAsked(
  asking: BehindRule,
  {
    end,
    path = pathOf("next"),
  }: Readonly<{ end: number; path?: readonly Segment[] }>,
): number {
  const snapshots = snapshotsOf(passage);
  const heardAt = (event: number) => {
    const snapshot = snapshots[event];
    if (snapshot === undefined) throw new Error("No snapshot.");
    return snapshot.heard;
  };
  const leader = { id: "leader", start: 0, end } as ChordHypothesis;
  const first = offersAsker(heardAt(2), pathOf("next"), C_MAJOR, undefined);
  first.offersOf(leader, undefined, [asking], () => []);
  let count = 0;
  offersAsker(heardAt(3), path, C_MAJOR, first.asked()).offersOf(
    leader,
    undefined,
    [asking],
    () => {
      count += 1;
      return [];
    },
  );
  return count;
}

describe("offersAsker", () => {
  it("keeps a rule's offers once a measure has passed since the chord ended", () => {
    expect(timesAsked(rule, { end: 1 })).toBe(0);
  });

  it("asks a rule again while notes arrive within a measure of the chord's end", () => {
    expect(timesAsked(rule, { end: 3 })).toBe(1);
  });

  it("asks a rule again where the best path changed before a measure had passed", () => {
    expect(timesAsked(rule, { end: 1, path: pathOf("another") })).toBe(1);
  });

  it("asks a rule that reads the other readings at every event", () => {
    expect(timesAsked({ ...rule, readsOtherReadings: true }, { end: 1 })).toBe(
      1,
    );
  });
});
