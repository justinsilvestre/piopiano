import { describe, expect, it } from "vitest";
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import {
  type ChordHypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { TestEvent } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import { chordId } from "#state/harmonicAnalysis/patterns/chord.ts";

/** Notes in one line, each a sixteenth, from the time given. */
const line = (at: number, names: readonly string[]): readonly TestEvent[] =>
  names.map((name, index) => ({
    at: at + index / 16,
    notes: [{ name, length: 1 / 16 }],
  }));

const tonic = (at: number): TestEvent => ({
  at,
  notes: [
    { name: "D3", length: 0.5, hand: "LeftHand" },
    { name: "F4", length: 0.5 },
    { name: "A4", length: 0.5 },
    { name: "D5", length: 0.5 },
  ],
});

/** i in D minor, then a measure in one line whose second beat holds vii°⁷'s upper notes, then i. */
const afterRoot = (firstBeat: readonly string[]): readonly TestEvent[] => [
  tonic(0),
  { at: 0.5, notes: [{ name: "A4", length: 0.5 }] },
  ...line(1, [
    ...firstBeat,
    ...["Bb5", "G5", "E5", "D5"],
    ...["C#5", "F#4", "G4", "A4"],
    ...["Bb4", "G4", "E4", "C#4"],
  ]),
  tonic(2),
];

/** The latest start of a live chord offered behind another by this rule at the end of the passage, by chord. */
function startBehind(
  events: readonly TestEvent[],
  name: string,
): number | undefined {
  const snapshot = snapshotsOf(events).at(-1) as Snapshot;
  return [...snapshot.hypotheses.values()]
    .filter(
      (each): each is ChordHypothesis =>
        each.kind === "Chord" &&
        isLive(each) &&
        chordId(each.chord) === name &&
        each.behind?.rule === "arpeggiatedSeventh",
    )
    .map((each) => each.start)
    .at(-1);
}

describe("behindArpeggiatedSeventh", () => {
  describe("where the root begins the measure and the upper notes follow on the next beat", () => {
    it("offers vii°⁷ from the root's beat", () => {
      expect(startBehind(afterRoot(["C#4", "F#5", "G5", "A5"]), "C♯°7")).toBe(
        2,
      );
    });
  });

  describe("where a note outside the chord is struck on a beat of its own before the upper notes", () => {
    it("offers nothing", () => {
      expect(
        startBehind(afterRoot(["C#4", "F5", "D5", "A5"]), "C♯°7"),
      ).toBeUndefined();
    });
  });
});
