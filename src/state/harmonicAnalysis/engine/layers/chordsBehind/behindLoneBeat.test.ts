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
const V7 = ["G2", "F4", "B4", "D5"];
const V = ["G2", "D4", "G4", "B4"];
const V7ofV = ["D3", "F#4", "A4", "C5"];

/** I and V⁷ in C major, then the given octave alone for a measure, then V⁷ of V and V. */
const octaveBeforeV7ofV = (octave: readonly string[]): readonly TestEvent[] => [
  struck(0, 1, I),
  struck(1, 1, V7),
  { at: 2, notes: octave.map((name) => right(name, 1)) },
  struck(3, 1, V7ofV),
  struck(4, 1, V),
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
          each.behind?.rule === "loneBeat",
      )
      .map((each) => snapshot.likelihoods.get(each.id) ?? 0),
  );
}

describe("behindLoneBeat", () => {
  describe("over a C octave alone a measure before V⁷ of V", () => {
    it("offers V⁷ of V from the octave, half as likely", () => {
      expect(likelihoodBehind(octaveBeforeV7ofV(["C4", "C5"]), 2, "D7")).toBe(
        0.5,
      );
    });
  });

  describe("over an E octave alone, which V⁷ of V does not hold", () => {
    it("offers nothing", () => {
      expect(likelihoodBehind(octaveBeforeV7ofV(["E4", "E5"]), 2, "D7")).toBe(
        0,
      );
    });
  });

  describe("over a C octave alone two measures before V⁷ of V", () => {
    it("offers nothing", () => {
      const passage: readonly TestEvent[] = [
        struck(0, 1, I),
        struck(1, 1, V7),
        { at: 2, notes: [right("C4", 2), right("C5", 2)] },
        struck(4, 1, V7ofV),
        struck(5, 1, V),
      ];
      expect(likelihoodBehind(passage, 2, "D7")).toBe(0);
    });
  });

  describe("over a C octave alone on the downbeat, with V⁷ of V on the third beat", () => {
    it("leaves V⁷ of V to the copy heard from the stronger beat", () => {
      const passage: readonly TestEvent[] = [
        struck(0, 1, I),
        struck(1, 1, V7),
        { at: 2, notes: [right("C4", 1 / 2), right("C5", 1 / 2)] },
        struck(5 / 2, 1 / 2, V7ofV),
        struck(3, 1, V),
      ];
      expect(likelihoodBehind(passage, 2, "D7")).toBe(0);
    });
  });
});
