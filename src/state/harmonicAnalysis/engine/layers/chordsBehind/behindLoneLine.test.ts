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

const I = ["C3", "E4", "G4", "C5"];
const V = ["G2", "D4", "G4", "B4"];

/** I and V in C major, then the given octave alone for a measure, then the chord given. */
const octaveAfterV = (
  octave: readonly string[],
  after: readonly string[],
): readonly TestEvent[] => [
  struck(0, 1, I),
  struck(1, 1, V),
  { at: 2, notes: octave.map((name) => right(name, 1)) },
  struck(3, 1, after),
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
          each.behind?.rule === "loneLine",
      )
      .map((each) => snapshot.likelihoods.get(each.id) ?? 0),
  );
}

describe("behindLoneLine", () => {
  describe("over a C octave alone after V", () => {
    const passage = octaveAfterV(["C4", "C5"], V);

    it("offers no copy of I, which the opener hears as a chord of its own", () => {
      expect(likelihoodBehind(passage, 2, "C")).toBe(0);
    });

    it("offers IV, half as likely", () => {
      expect(likelihoodBehind(passage, 2, "F")).toBe(0.5);
    });

    it("offers nothing that does not hold the note", () => {
      expect(likelihoodBehind(passage, 2, "G")).toBe(0);
    });
  });

  describe("over a G octave alone after ii, before V⁷", () => {
    const passage: readonly TestEvent[] = [
      struck(0, 1, I),
      struck(1, 1, ["D3", "F4", "A4", "D5"]),
      { at: 2, notes: [right("G3", 1), right("G4", 1)] },
      struck(3, 1, ["G2", "F4", "B4", "D5"]),
      struck(4, 1, I),
    ];

    it("offers I, half as likely", () => {
      expect(likelihoodBehind(passage, 2, "C")).toBe(0.5);
    });

    it("offers no triad on the root of V⁷", () => {
      expect(likelihoodBehind(passage, 2, "G")).toBe(0);
    });
  });

  describe("over a G octave alone after V, which holds it", () => {
    it("offers nothing", () => {
      expect(likelihoodBehind(octaveAfterV(["G3", "G4"], I), 2, "C")).toBe(0);
    });
  });
});
