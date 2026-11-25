import { describe, expect, it } from "vitest";
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import type { ChordHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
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

/** I in C major over a held C, with F and A struck briefly in place of E and G just before the second beat, then V⁷ and I. */
const neighbourOverHeldC: readonly TestEvent[] = [
  {
    at: 0,
    notes: [
      left("C3", 1),
      right("E4", 0.4375),
      right("G4", 0.4375),
      right("C5", 0.4375),
    ],
  },
  { at: 0.4375, notes: [right("F4", 0.0625), right("A4", 0.0625)] },
  { at: 0.5, notes: [right("E4", 0.5), right("G4", 0.5), right("C5", 0.5)] },
  {
    at: 1,
    notes: [
      left("G2", 0.5),
      right("D4", 0.5),
      right("F4", 0.5),
      right("B4", 0.5),
    ],
  },
  {
    at: 1.5,
    notes: [
      left("C3", 0.5),
      right("E4", 0.5),
      right("G4", 0.5),
      right("C5", 0.5),
    ],
  },
];

/** The chords the rule offers behind others at the end of the passage, from the event given. */
function chordsBehind(
  events: readonly TestEvent[],
  event: number,
): readonly ChordHypothesis[] {
  const snapshot = snapshotsOf(events).at(-1) as Snapshot;
  return [...snapshot.hypotheses.values()].filter(
    (each): each is ChordHypothesis =>
      each.kind === "Chord" &&
      each.start === event &&
      each.behind?.rule === "setAsideAsManyNotes",
  );
}

describe("behindSetAsideAsManyNotes", () => {
  describe("over a held C, where F and A sound briefly and the ranking sets F aside for C", () => {
    it("offers F behind C", () => {
      expect(
        chordsBehind(neighbourOverHeldC, 1).map((each) => chordId(each.chord)),
      ).toEqual(["F"]);
    });

    it("ends F where its own span ends", () => {
      expect(chordsBehind(neighbourOverHeldC, 1)[0]?.end).toBe(2);
    });
  });
});
