import { describe, expect, it } from "vitest";
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import {
  type ChordHypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type {
  TestEvent,
  TestNote,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import { chordId } from "#state/harmonicAnalysis/patterns/chord.ts";

const right = (name: string, length: number): TestNote => ({ name, length });
const left = (name: string, length: number): TestNote => ({
  name,
  length,
  hand: "LeftHand",
});

/** A chord of the given notes, the first in the left hand, struck at the given time for the given length. */
const struck = (
  at: number,
  length: number,
  [bass, ...upper]: readonly string[],
): TestEvent => ({
  at,
  notes: [
    left(bass as string, length),
    ...upper.map((name) => right(name, length)),
  ],
});

/** I and V in C major, then the given notes for half a measure, then I. */
const afterV = (notes: readonly string[]): readonly TestEvent[] => [
  struck(0, 0.5, ["C3", "E4", "G4", "C5"]),
  struck(0.5, 0.5, ["G2", "D4", "G4", "B4"]),
  struck(1, 0.5, notes),
  struck(1.5, 0.5, ["C3", "E4", "G4", "C5"]),
];

/** The likelihood of the chord offered behind another by this rule at the end of the passage, from the event given, by chord. */
function likelihoodBehind(
  events: readonly TestEvent[],
  event: number,
  name: string,
): number {
  const snapshot = snapshotsOf(events).at(-1) as Snapshot;
  return Math.max(
    0,
    ...[...snapshot.hypotheses.values()]
      .filter(
        (each): each is ChordHypothesis =>
          each.kind === "Chord" &&
          isLive(each) &&
          each.start === event &&
          chordId(each.chord) === name &&
          each.behind?.rule === "dominantSeventh",
      )
      .map((each) => snapshot.likelihoods.get(each.id) ?? 0),
  );
}

describe("behindDominantSeventh", () => {
  describe("after V", () => {
    it("offers V⁷ behind D and F alone, half as likely", () => {
      expect(likelihoodBehind(afterV(["D3", "F4", "D5"]), 2, "G7")).toBe(0.5);
    });

    it("offers V⁷ behind B and F alone, half as likely", () => {
      expect(likelihoodBehind(afterV(["B2", "F4", "B4"]), 2, "G7")).toBe(0.5);
    });

    it("offers nothing behind a complete vii°", () => {
      expect(likelihoodBehind(afterV(["B2", "D4", "F4", "B4"]), 2, "G7")).toBe(
        0,
      );
    });
  });

  describe("after IV, over the bass of I falling to B♭ under its E", () => {
    it("offers V⁷ of IV behind E and B♭, half as likely", () => {
      const seventhAlone: readonly TestEvent[] = [
        struck(0, 0.5, ["F3", "A4", "C5"]),
        { at: 0.5, notes: [left("C3", 1 / 8), right("E5", 1)] },
        { at: 0.625, notes: [left("Bb2", 7 / 8)] },
        struck(1.5, 0.5, ["A2", "F4", "C5"]),
      ];
      expect(likelihoodBehind(seventhAlone, 2, "C7")).toBe(0.5);
    });
  });

  describe("over vii°⁶ between I and I⁶", () => {
    it("offers nothing behind it", () => {
      const passing: readonly TestEvent[] = [
        struck(0, 0.5, ["C3", "E4", "G4", "C5"]),
        struck(0.5, 0.5, ["D3", "F4", "B4", "D5"]),
        struck(1, 0.5, ["E3", "G4", "C5"]),
      ];
      expect(likelihoodBehind(passing, 1, "G7")).toBe(0);
    });
  });
});
