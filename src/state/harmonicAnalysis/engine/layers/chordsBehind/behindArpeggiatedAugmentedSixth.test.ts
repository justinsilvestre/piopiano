import { describe, expect, it } from "vitest";
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import {
  type ChordHypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { TestEvent } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import { chordId } from "#state/harmonicAnalysis/patterns/chord.ts";

const block = (at: number, names: readonly string[]): TestEvent => ({
  at,
  notes: names.map((name, index) => ({
    name,
    length: 0.5,
    ...(index === 0 ? { hand: "LeftHand" as const } : {}),
  })),
});

/**
 * i and V in E minor, then a measure whose first half is one line of eighths and whose second half is a German sixth chord on C, then V and i,
 * as in Mozart's K. 283, III, m. 134.
 */
const arpeggiatedBefore = (line: readonly string[]): readonly TestEvent[] => [
  block(0, ["E3", "G4", "B4", "E5"]),
  block(0.5, ["B2", "D#4", "F#4", "B4"]),
  ...line.map((name, index) => ({
    at: 1 + index / 8,
    notes: [{ name, length: 1 / 8 }],
  })),
  block(1.5, ["C3", "E4", "G4", "A#4"]),
  block(2, ["B2", "D#4", "F#4", "B4"]),
  block(2.5, ["E3", "G4", "B4", "E5"]),
];

/** The start of a live chord offered behind another by this rule in the snapshot after the event given, by chord. */
function startBehind(
  events: readonly TestEvent[],
  name: string,
  event = -1,
): number | undefined {
  const snapshot = snapshotsOf(events).at(event) as Snapshot;
  return [...snapshot.hypotheses.values()]
    .filter(
      (each): each is ChordHypothesis =>
        each.kind === "Chord" &&
        isLive(each) &&
        chordId(each.chord) === name &&
        each.behind?.rule === "arpeggiatedAugmentedSixth",
    )
    .map((each) => each.start)
    .at(-1);
}

describe("behindArpeggiatedAugmentedSixth", () => {
  describe("where the line leaps through the chord's notes and passes by step into its augmented sixth", () => {
    it("offers the German sixth from the line's first note", () => {
      expect(
        startBehind(arpeggiatedBefore(["G5", "E5", "C5", "B4"]), "CGer⁺⁶"),
      ).toBe(2);
    });

    it("offers nothing before the augmented sixth has been heard", () => {
      expect(
        startBehind(arpeggiatedBefore(["G5", "E5", "C5", "B4"]), "CGer⁺⁶", 5),
      ).toBeUndefined();
    });
  });

  describe("where the line leaps to a note outside the chord", () => {
    it("offers nothing", () => {
      expect(
        startBehind(arpeggiatedBefore(["G5", "D5", "C5", "B4"]), "CGer⁺⁶"),
      ).toBeUndefined();
    });
  });

  describe("where the line only moves by step", () => {
    it("offers nothing", () => {
      expect(
        startBehind(arpeggiatedBefore(["E5", "D5", "C5", "B4"]), "CGer⁺⁶"),
      ).toBeUndefined();
    });
  });
});
