import { describe, expect, it } from "vitest";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import {
  chordsOf,
  expectationAt,
  outcomesAt,
} from "#state/harmonicAnalysis/engine/expectationsForTest.ts";

const DOMINANT = "dominant-resolves:numeral:chord:1:G:C";

const after = (last: readonly string[]) =>
  snapshotsOf(chordsOf([["C5", "E4", "C3"], ["B4", "D4", "G2"], last]));

const toTonic = after(["C5", "E4", "C3"]);
const toSubmediant = after(["C5", "E4", "A2"]);
const toSubdominant = after(["A4", "F4", "F2"]);
const toSeventh = snapshotsOf(
  chordsOf([
    ["C5", "E4", "C3"],
    ["B4", "D4", "G2"],
    ["B4", "F4", "G2"],
    ["C5", "E4", "C3"],
  ]),
);

describe("dominantExpectations", () => {
  it("expects the tonic chord, or the chord on the sixth degree in its place", () => {
    expect(
      expectationAt(toTonic, 1, DOMINANT)?.projected.map((each) =>
        each.kind === "Chord" ? each.chord.root.letter : undefined,
      ),
    ).toEqual(["C", "A"]);
  });

  it("is about the chord and raised by its Roman numeral", () => {
    expect(expectationAt(toTonic, 1, DOMINANT)?.about).toEqual({
      kind: "Reading",
      hypothesisId: "chord:1:G",
    });
  });

  it("stays open while the dominant sounds", () => {
    expect(outcomesAt(toTonic, 1, DOMINANT)).toEqual([]);
  });

  it("is met by the tonic chord, which gives the answer", () => {
    expect(expectationAt(toTonic, 2, DOMINANT)?.answers).toEqual([
      {
        outcome: "Met",
        at: 2,
        by: { kind: "Reading", hypothesisId: "chord:2:C" },
      },
    ]);
  });

  it("is met by the chord on the sixth degree", () => {
    expect(outcomesAt(toSubmediant, 2, DOMINANT)).toEqual(["Met"]);
  });

  it("is gone against by the subdominant", () => {
    expect(outcomesAt(toSubdominant, 2, DOMINANT)).toEqual(["GoneAgainst"]);
  });

  it("passes to the dominant seventh that follows on the same root", () => {
    expect(expectationAt(toSeventh, 3, DOMINANT)?.answers).toEqual([
      {
        outcome: "Released",
        at: 2,
        by: { kind: "Reading", hypothesisId: "chord:2:G7" },
      },
    ]);
  });
});
