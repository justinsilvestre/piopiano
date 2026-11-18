import { describe, expect, it } from "vitest";
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import type {
  TestEvent,
  TestNote,
} from "#state/harmonicAnalysis/observations/passageForTest.ts";

const right = (name: string, length: number): TestNote => ({ name, length });
const left = (name: string, length: number): TestNote => ({
  name,
  length,
  hand: "LeftHand",
});

/** A G major seventh chord struck for a beat, a G4 on the next beat, then a D3 and F♯4 struck at the given time, both members of the chord. */
const afterSeventh = (at: number): readonly TestEvent[] => [
  {
    at: 0,
    notes: [
      left("G2", 0.25),
      right("B3", 0.25),
      right("D4", 0.25),
      right("F#4", 0.25),
    ],
  },
  { at: 0.25, notes: [right("G4", 0.25)] },
  { at, notes: [left("D3", 0.25), right("F#4", 0.25)] },
];

const hasChordAt = (events: readonly TestEvent[], id: string) =>
  (snapshotsOf(events).at(-1) as Snapshot).hypotheses.has(id);

describe("chords repeating part of a chord heard in full", () => {
  it("open a chord over a new bass struck on the beat", () => {
    expect(hasChordAt(afterSeventh(0.5), "chord:2:D")).toBe(true);
  });

  it("open no chord over a new bass struck between beats", () => {
    expect(hasChordAt(afterSeventh(0.625), "chord:2:D")).toBe(false);
  });
});

describe("a chord heard with a member missing", () => {
  /** C and E over C, read as C major without its fifth and as A minor without its root, then the A struck above them. */
  const rootArrivesAbove: readonly TestEvent[] = [
    { at: 0, notes: [left("C3", 0.5), right("E5", 0.25)] },
    { at: 0.25, notes: [right("A4", 0.25)] },
  ];

  it("is not closed by a chord heard in full whose root is not among its notes", () => {
    const snapshot = snapshotsOf(rootArrivesAbove).at(-1) as Snapshot;
    expect(snapshot.hypotheses.get("chord:0:C")?.status).not.toBe("Closed");
  });
});
