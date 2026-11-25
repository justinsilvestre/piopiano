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

/** Notes struck at the given time, the first in the left hand, each lasting an eighth. */
const eighth = (
  at: number,
  [bass, ...upper]: readonly string[],
): TestEvent => ({
  at,
  notes: [
    left(bass as string, 1 / 8),
    ...upper.map((name) => right(name, 1 / 8)),
  ],
});

const tonic = (at: number) => struck(at, 0.5, ["C3", "E4", "G4", "C5"]);

/** I in C major, then the bass D3, B3 and the given notes in eighths under F5, then I. */
const afterVii = (notes: readonly string[]): readonly TestEvent[] => [
  tonic(0),
  eighth(0.5, ["D3", "F5"]),
  eighth(0.625, ["B3", "F5"]),
  eighth(0.75, notes),
  tonic(1),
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
          each.behind?.rule === "seventhFromTriad",
      )
      .map((each) => snapshot.likelihoods.get(each.id) ?? 0),
  );
}

/** The span of the chord offered behind another by this rule at the end of the passage, from the event given, by chord. */
function spanBehind(
  events: readonly TestEvent[],
  event: number,
  name: string,
): readonly (number | undefined)[] {
  const snapshot = snapshotsOf(events).at(-1) as Snapshot;
  return [...snapshot.hypotheses.values()]
    .filter(
      (each): each is ChordHypothesis =>
        each.kind === "Chord" &&
        isLive(each) &&
        each.start === event &&
        chordId(each.chord) === name &&
        each.behind?.rule === "seventhFromTriad",
    )
    .map((each) => each.end);
}

/** I in C major, then vii°⁶ whose root arrives on beat 4 under F5, the F5 decorated by the given note between beats, then I. */
const withNeighbourTone = (decoration: string): readonly TestEvent[] => [
  tonic(0),
  eighth(0.5, ["D3", "F5"]),
  eighth(0.625, ["B3", "F5"]),
  eighth(0.75, ["G3", "F5"]),
  {
    at: 0.875,
    notes: [left("B3", 1 / 8), right(decoration, 1 / 16)],
  },
  { at: 0.9375, notes: [right("F5", 1 / 16)] },
  tonic(1),
];

describe("behindSeventhFromTriad", () => {
  describe("over vii°⁶ whose root arrives with a neighbour tone above it", () => {
    it("goes on offering V⁷ behind the triad preferred next, up to the tonic", () => {
      expect(spanBehind(withNeighbourTone("E5"), 1, "G7")).toEqual([6]);
    });

    it("stops at a note outside it that leaves by leap", () => {
      const leaping: readonly TestEvent[] = [
        ...withNeighbourTone("E5").slice(0, 5),
        { at: 0.9375, notes: [right("C5", 1 / 16)] },
        tonic(1),
      ];
      expect(spanBehind(leaping, 1, "G7")).not.toContainEqual(6);
    });
  });

  describe("over vii°⁶ whose root follows within the next beat", () => {
    it("offers V⁷ behind it where the root comes with the seventh chord's notes alone", () => {
      expect(likelihoodBehind(afterVii(["G3", "F5"]), 1, "G7")).toBeGreaterThan(
        0,
      );
    });

    it("offers nothing where the root comes with the tonic's notes", () => {
      expect(likelihoodBehind(afterVii(["C3", "E4", "G4"]), 1, "G7")).toBe(0);
    });
  });

  describe("over vii°⁶ whose root comes two beats later", () => {
    it("offers nothing behind it", () => {
      const late: readonly TestEvent[] = [
        struck(0, 0.25, ["C3", "E4", "G4", "C5"]),
        eighth(0.25, ["D3", "F5"]),
        eighth(0.375, ["B3", "F5"]),
        eighth(0.5, ["D3", "F5"]),
        eighth(0.625, ["B3", "F5"]),
        eighth(0.75, ["G3", "F5"]),
        eighth(0.875, ["D4", "F5"]),
        tonic(1),
      ];
      expect(likelihoodBehind(late, 1, "G7")).toBe(0);
    });
  });

  describe("over the diminished triad of a vii°⁷'s upper notes", () => {
    it("offers vii°⁷ behind it where its root follows within the next beat", () => {
      const rootLater: readonly TestEvent[] = [
        tonic(0),
        eighth(0.5, ["D3", "Ab5"]),
        eighth(0.625, ["F3", "Ab5"]),
        eighth(0.75, ["B2", "Ab5"]),
        eighth(0.875, ["D3", "Ab5"]),
        tonic(1),
      ];
      expect(likelihoodBehind(rootLater, 1, "B°7")).toBeGreaterThan(0);
    });
  });
});
