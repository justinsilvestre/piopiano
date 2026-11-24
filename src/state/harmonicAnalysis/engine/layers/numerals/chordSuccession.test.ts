import { describe, expect, it } from "vitest";
import {
  hypothesisAt,
  snapshotsOf,
} from "#state/harmonicAnalysis/engine/engineForTest.ts";
import type { TestEvent } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

/** I–V⁶–I in half notes with every voice moving by step or holding: C3 B2 C3 in the bass, E4 D4 E4, G4 held, C5 D5 C5. */
const stepwise: readonly TestEvent[] = [
  ["C3", "E4", "G4", "C5"],
  ["B2", "D4", "G4", "D5"],
  ["C3", "E4", "G4", "C5"],
].map((names, index) => ({
  at: index / 2,
  notes: names.map((name, voice) => ({
    name,
    length: 0.5,
    hand: voice === 0 ? ("LeftHand" as const) : undefined,
  })),
}));

const snapshots = snapshotsOf(stepwise);
const statusAt = (eventIndex: number, id: string) =>
  hypothesisAt(snapshots, eventIndex, id)?.status;

describe("analyse on I–V–I with every voice moving by step", () => {
  it("finds the tonic decorated by the notes of V unlikely once the tonic returns", () => {
    expect(statusAt(2, "chord:0:C")).toBe("Unlikely");
  });

  it("hears V as a chord of its own", () => {
    expect(statusAt(1, "chord:1:G")).toBe("Open");
  });

  it("hears the tonic as ending where V begins, as a rival hypothesis", () => {
    expect(statusAt(1, "chord:0-1:C")).toBe("Ended");
  });

  it("hears V as ending where the tonic returns, as a rival hypothesis", () => {
    expect(statusAt(2, "chord:1-2:G")).toBe("Ended");
  });

  it("hears the returning tonic as a chord of its own", () => {
    expect(statusAt(2, "chord:2:C")).toBe("Open");
  });

  it("hears tonic–dominant–tonic in C major across the three chords", () => {
    expect(
      hypothesisAt(
        snapshots,
        2,
        "progression:TonicDominantTonic:numeral:chord:0-1:C:C",
      )?.fit,
    ).toBe(1);
  });
});
