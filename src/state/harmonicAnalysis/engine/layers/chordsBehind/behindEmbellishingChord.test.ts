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

/** V⁷ and I in C major, a measure after the passage given begins. */
const cadence: readonly TestEvent[] = [
  { at: 1, notes: [left("G2", 0.5), right("B3", 0.5), right("F4", 0.5)] },
  { at: 1.5, notes: [left("C3", 0.5), right("C4", 0.5), right("E4", 0.5)] },
];

/** I over a held C, with F and A struck at the time given, each going on to the note below. */
const neighbourSixFour = (at: number): readonly TestEvent[] => [
  { at: 0, notes: [left("C3", 1), right("E4", at), right("G4", at)] },
  { at, notes: [right("F4", 0.25), right("A4", 0.25)] },
  { at: at + 0.25, notes: [right("E4", 0.25), right("G4", 0.25)] },
  ...cadence,
];

/** i in A minor, then v⁶ struck on the half beat before beat 3 as the bass passes down to iv⁶, its notes each going on by step. */
const passingOnHalfBeat: readonly TestEvent[] = [
  { at: 0, notes: [left("A2", 0.375), left("C3", 0.375), right("C5", 0.125)] },
  { at: 0.125, notes: [right("A4", 0.125)] },
  { at: 0.25, notes: [right("C5", 0.125)] },
  {
    at: 0.375,
    notes: [left("G2", 0.125), left("B2", 0.125), right("E5", 0.125)],
  },
  { at: 0.5, notes: [left("F2", 0.375), left("A2", 0.375), right("D5", 0.5)] },
  ...cadence,
];

/** I, then V⁶ struck on the half beat before beat 3 as the bass passes down to vi, its G struck again and its other notes going on by step. */
const passingWithCommonTone: readonly TestEvent[] = [
  {
    at: 0,
    notes: [left("C3", 0.375), right("E4", 0.375), right("G4", 0.375)],
  },
  {
    at: 0.375,
    notes: [left("B2", 0.125), right("D4", 0.125), right("G4", 0.125)],
  },
  { at: 0.5, notes: [left("A2", 0.5), right("C4", 0.5), right("E4", 0.5)] },
  ...cadence,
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
          each.behind?.rule === "embellishingChord",
      )
      .map((each) => snapshot.likelihoods.get(each.id) ?? 0),
  );
}

describe("behindEmbellishingChord", () => {
  describe("over a neighbour six-four struck between half beats", () => {
    it("offers nothing", () => {
      expect(likelihoodBehind(neighbourSixFour(0.3125), 1, "F")).toBe(0);
    });
  });

  describe("over a passing chord struck on the half beat", () => {
    it("offers it", () => {
      expect(likelihoodBehind(passingOnHalfBeat, 3, "Em")).toBeGreaterThan(0);
    });
  });

  describe("over a passing chord that strikes a note of the chord around it again", () => {
    it("offers it", () => {
      expect(likelihoodBehind(passingWithCommonTone, 1, "G")).toBeGreaterThan(
        0,
      );
    });
  });
});
