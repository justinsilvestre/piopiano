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
 * I and V⁷ in C major, then E and C held over a bass that runs C, the given note an eighth later, A and B, then I again:
 * with G♯, the bass makes the triad an augmented one with a chromatic note that steps on to A (Kostka, Payne & Almén, p. 187).
 */
const overTheBass = (afterC: string): readonly TestEvent[] => [
  struck(0, 0.5, ["C3", "E4", "G4", "C5"]),
  struck(0.5, 0.5, ["G2", "D4", "F4", "B4"]),
  {
    at: 1,
    notes: [left("C3", 1 / 8), right("E4", 1 / 2), right("C5", 1 / 2)],
  },
  { at: 9 / 8, notes: [left(afterC, 1 / 8)] },
  { at: 10 / 8, notes: [left("A2", 1 / 8)] },
  { at: 11 / 8, notes: [left("B2", 1 / 8)] },
  struck(1.5, 0.5, ["C3", "E4", "G4", "C5"]),
];

/** The likeliest of the live chords at the end of the passage that begin at the event given, by chord, and only those offered behind others where asked. */
function likelihoodOf(
  events: readonly TestEvent[],
  event: number,
  name: string,
  onlyBehind = false,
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
          (!onlyBehind || each.behind?.rule === "withoutDissonance"),
      )
      .map((each) => snapshot.likelihoods.get(each.id) ?? 0),
  );
}

describe("behindWithoutDissonance", () => {
  describe("over a G♯ that steps on to A under C and E", () => {
    it("keeps the augmented triad preferred", () => {
      expect(likelihoodOf(overTheBass("G#2"), 2, "C+")).toBe(1);
    });

    it("offers the C-major triad behind it, half as likely", () => {
      expect(likelihoodOf(overTheBass("G#2"), 2, "C", true)).toBe(0.5);
    });
  });

  describe("over a G♯ left by leap", () => {
    it("offers nothing behind the augmented triad", () => {
      const leapingAway: readonly TestEvent[] = [
        ...overTheBass("G#2").slice(0, 4),
        { at: 10 / 8, notes: [left("E2", 1 / 8)] },
        { at: 11 / 8, notes: [left("E2", 1 / 8)] },
        struck(1.5, 0.5, ["C3", "E4", "G4", "C5"]),
      ];
      expect(likelihoodOf(leapingAway, 2, "C", true)).toBe(0);
    });
  });
});
