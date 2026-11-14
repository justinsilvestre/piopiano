import { describe, expect, it } from "vitest";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import type { TestEvent } from "#state/harmonicAnalysis/observations/passageForTest.ts";

/** Chords in half notes, each written from the bass up, the bass in the left hand. */
function chords(
  ...voicings: readonly (readonly string[])[]
): readonly TestEvent[] {
  return voicings.map(([bass = "C3", ...upper], index) => ({
    at: index / 2,
    notes: [
      { name: bass, length: 0.5, hand: "LeftHand" as const },
      ...upper.map((name) => ({ name, length: 0.5 })),
    ],
  }));
}

/** What the engine holds of the given kind after the whole passage, as "label" for each hypothesis not ruled out. */
function labelsOf(
  events: readonly TestEvent[],
  kind: string,
): readonly string[] {
  const snapshot = snapshotsOf(events).at(-1);
  return [...(snapshot?.hypotheses.values() ?? [])].flatMap((hypothesis) =>
    hypothesis.kind === kind && hypothesis.status !== "Closed"
      ? [hypothesis.label]
      : [],
  );
}

const tonic = ["C3", "E4", "G4", "C5"];

describe("cadences heard by the engine", () => {
  it("hears V in root position leading to I⁶ as an evaded cadence", () => {
    const events = chords(
      tonic,
      ["G2", "D4", "G4", "B4"],
      ["E3", "C4", "G4", "C5"],
    );
    expect(labelsOf(events, "Cadence")).toContain("Evaded cadence in C major");
  });

  it("hears no evaded cadence where V leads to I in root position", () => {
    const events = chords(tonic, ["G2", "D4", "G4", "B4"], tonic);
    expect(labelsOf(events, "Cadence")).not.toContain(
      "Evaded cadence in C major",
    );
  });
});
