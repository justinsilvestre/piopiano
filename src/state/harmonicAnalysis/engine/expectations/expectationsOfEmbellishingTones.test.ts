import { describe, expect, it } from "vitest";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import {
  expectationAt,
  outcomesAt,
} from "#state/harmonicAnalysis/engine/expectations/expectationsForTest.ts";
import type { TestEvent } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

/** C D E F G in quarter notes over a C held in the bass. The F is note 4, heard over the C-major chord that the E completes. */
const scaleOverC: readonly TestEvent[] = ["C5", "D5", "E5", "F5", "G5"].map(
  (name, index) => ({
    at: index / 4,
    notes: [
      { name, length: 0.25 },
      ...(index === 0
        ? [{ name: "C3", length: 1.25, hand: "LeftHand" as const }]
        : []),
    ],
  }),
);

const scale = snapshotsOf(scaleOverC);

const PASSING = "left:melody:4:Passing:4";
const NEIGHBOR = "left:melody:4:Neighbor:4";

describe("embellishingToneExpectations", () => {
  it("rests on the condition of the pattern's definition that says how the note is left", () => {
    expect(expectationAt(scale, 3, PASSING)?.ground).toMatchObject({
      kind: "Definition",
      condition: "It is left by step in the same direction.",
    });
  });

  it("names a passing tone for the step onward it expects", () => {
    expect(expectationAt(scale, 3, PASSING)?.label).toBe("F on up by step");
  });

  it("names a neighbor tone for the note it expects to return to", () => {
    expect(expectationAt(scale, 3, NEIGHBOR)?.label).toBe("F to E");
  });

  it("leaves both readings of the note open until the next note of its line is heard", () => {
    expect([
      outcomesAt(scale, 3, PASSING),
      outcomesAt(scale, 3, NEIGHBOR),
    ]).toEqual([[], []]);
  });

  it("is met for the passing tone when the line steps on", () => {
    expect(outcomesAt(scale, 4, PASSING)).toEqual(["Met"]);
  });

  it("is gone against for the neighbor tone when the line steps on", () => {
    expect(outcomesAt(scale, 4, NEIGHBOR)).toEqual(["GoneAgainst"]);
  });
});
