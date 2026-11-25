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

/**
 * A measure of A minor's tonic and one of its subdominant, then a measure whose left hand strikes F2 on the downbeat and then breaks
 * the given notes above it in eighths, under a held A4, then the dominant.
 */
const brokenOverF = (figure: readonly string[]): readonly TestEvent[] => [
  struck(0, 0.5, ["A2", "C4", "E4", "A4"]),
  struck(0.5, 0.5, ["D3", "D4", "F4", "A4"]),
  { at: 1, notes: [left("F2", 0.125), right("A4", 1)] },
  ...figure.map((name, index) => ({
    at: 1 + (index + 1) / 8,
    notes: [left(name, 0.125)],
  })),
  struck(2, 1, ["E2", "E4", "G#4", "B4"]),
];

/** The likelihood of the chord offered behind another by this rule at the end of the passage, at its likeliest, by chord. */
function likelihoodBehind(events: readonly TestEvent[], name: string): number {
  const snapshot = snapshotsOf(events).at(-1) as Snapshot;
  return Math.max(
    0,
    ...[...snapshot.hypotheses.values()]
      .filter(
        (each): each is ChordHypothesis =>
          each.kind === "Chord" &&
          isLive(each) &&
          chordId(each.chord) === name &&
          each.behind?.rule === "augmentedSixth",
      )
      .map((each) => snapshot.likelihoods.get(each.id) ?? 0),
  );
}

describe("behindAugmentedSixth", () => {
  describe("in a measure whose bass F2 stops before D♯ sounds above it", () => {
    it("offers the Italian augmented sixth chord on F", () => {
      expect(
        likelihoodBehind(
          brokenOverF(["A3", "D#4", "A3", "D#4", "A3", "D#4", "A3"]),
          "FIt⁺⁶",
        ),
      ).toBeGreaterThan(0);
    });
  });

  describe("in the same measure with D in the place of D♯", () => {
    it("offers no augmented sixth chord", () => {
      expect(
        likelihoodBehind(
          brokenOverF(["A3", "D4", "A3", "D4", "A3", "D4", "A3"]),
          "FIt⁺⁶",
        ),
      ).toBe(0);
    });
  });

  describe("in a measure whose figure also holds C, a fifth above the bass", () => {
    it("offers the German augmented sixth chord on F", () => {
      expect(
        likelihoodBehind(
          brokenOverF(["C4", "D#4", "A3", "C4", "D#4", "A3", "C4"]),
          "FGer⁺⁶",
        ),
      ).toBeGreaterThan(0);
    });
  });

  describe("in a measure that begins after its bass F2, struck in the measure before, has stopped", () => {
    it("offers no augmented sixth chord", () => {
      const events = brokenOverF(["A3", "D#4", "A3", "D#4", "A3", "D#4", "A3"]);
      const shifted = [
        events[0] as TestEvent,
        struck(0.5, 0.375, ["D3", "D4", "F4", "A4"]),
        { at: 0.875, notes: [left("F2", 0.125)] },
        { at: 1, notes: [right("A4", 1)] },
        ...events.slice(3),
      ];
      expect(likelihoodBehind(shifted, "FIt⁺⁶")).toBe(0);
    });
  });

  describe("in a measure whose figure strikes G, which belongs to no augmented sixth chord on F", () => {
    it("offers no augmented sixth chord", () => {
      expect(
        likelihoodBehind(
          brokenOverF(["G3", "D#4", "G3", "D#4", "G3", "D#4", "G3"]),
          "FIt⁺⁶",
        ),
      ).toBe(0);
    });
  });
});
