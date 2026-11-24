import { describe, expect, it } from "vitest";
import { chords } from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import { reachesAt } from "#state/harmonicAnalysis/engine/expectations/expectationsForTest.ts";
import { sequenceExpectations } from "#state/harmonicAnalysis/engine/expectations/expectationsOfSequences.ts";

/** Roots falling by fifths from C through F, B and E. */
const fallingFifths = [
  ["C3", "E4", "G4", "C5"],
  ["F2", "F4", "A4", "C5"],
  ["B2", "D4", "F4", "B4"],
  ["E3", "E4", "G4", "B4"],
];

const AT_E =
  "sequence-overrides-function:sequence:descending-fifths-sequence:chord:0:C:chord:3:Em";

/** The snapshot after the last of the half-note chords, each written from the bass up. */
const heardAfter = (...rows: readonly (readonly string[])[]) =>
  snapshotsOf(chords(...rows)).at(-1) as Snapshot;

const raised = (snapshot: Snapshot, id: string) =>
  sequenceExpectations(
    snapshot.heard,
    snapshot.hypotheses,
    reachesAt(snapshot),
  ).find((each) => each.id === id);

const outcomesOf = (snapshot: Snapshot, id: string) =>
  raised(snapshot, id)?.answers.map((each) => each.outcome);

describe("sequenceExpectations", () => {
  it("expects the pattern to go on from the chord that completes its first repetition", () => {
    expect(raised(heardAfter(...fallingFifths), AT_E)?.label).toBe(
      "the sequence going on",
    );
  });

  it("is met by a chord whose root falls by a fifth again", () => {
    expect(
      outcomesOf(heardAfter(...fallingFifths, ["A2", "E4", "A4", "C5"]), AT_E),
    ).toEqual(["Met"]);
  });

  it("is gone against by a chord that leaves the pattern", () => {
    expect(
      outcomesOf(heardAfter(...fallingFifths, ["D3", "D4", "F4", "A4"]), AT_E),
    ).toEqual(["GoneAgainst"]);
  });
});
