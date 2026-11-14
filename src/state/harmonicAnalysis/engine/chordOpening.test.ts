import { describe, expect, it } from "vitest";
import {
  hypothesisAt,
  snapshotsOf,
} from "#state/harmonicAnalysis/engine/engineForTest.ts";
import type { TestEvent } from "#state/harmonicAnalysis/observations/passageForTest.ts";

/** C, E, and G struck over the given bass. */
const triadOver = (bass: string): readonly TestEvent[] => [
  {
    at: 0,
    notes: [
      { name: "C5", length: 1 },
      { name: "E5", length: 1 },
      { name: "G5", length: 1 },
      { name: bass, length: 1, hand: "LeftHand" },
    ],
  },
];

describe("openedChords", () => {
  it("opens a chord over a bass that is one of its members", () => {
    expect(
      hypothesisAt(snapshotsOf(triadOver("E3")), 0, "chord:0:C"),
    ).toBeDefined();
  });

  it("opens no chord over a bass outside it", () => {
    expect(
      hypothesisAt(snapshotsOf(triadOver("F#3")), 0, "chord:0:C"),
    ).toBeUndefined();
  });
});
