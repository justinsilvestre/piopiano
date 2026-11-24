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

/** The live chords offered behind others by this rule at the end of the passage. */
function offeredBehind(events: readonly TestEvent[]) {
  const snapshot = snapshotsOf(events).at(-1) as Snapshot;
  const chords = [...snapshot.hypotheses.values()].filter(
    (each): each is ChordHypothesis =>
      each.kind === "Chord" &&
      isLive(each) &&
      each.behind?.rule === "oldChordThroughLeap",
  );
  return { snapshot, chords };
}

/**
 * A C-major triad on the downbeat, then F4 and D4 leapt down to on the second beat, then the notes given at the time given,
 * then V⁷ and I in C major.
 */
const leapsThen = (
  at: number,
  [upper, lower]: readonly string[],
): readonly TestEvent[] => [
  {
    at: 0,
    notes: [
      left("C3", 1 / 4),
      right("G5", 1 / 4),
      right("E5", 1 / 4),
      right("C5", 1 / 4),
    ],
  },
  { at: 1 / 4, notes: [right("F4", at - 1 / 4), right("D4", at - 1 / 4)] },
  {
    at,
    notes: [right(upper as string, 1 - at), right(lower as string, 1 - at)],
  },
  {
    at: 1,
    notes: [
      left("G2", 1 / 4),
      right("G5", 1 / 4),
      right("D5", 1 / 4),
      right("B4", 1 / 4),
    ],
  },
  { at: 5 / 4, notes: [right("F4", 1 / 4), right("D4", 1 / 4)] },
  {
    at: 3 / 2,
    notes: [left("C3", 1 / 2), right("E4", 1 / 2), right("C4", 1 / 2)],
  },
];

describe("behindThroughLeap", () => {
  describe("where the notes leapt to step down into the chord before on the next beat", () => {
    const appoggiaturas = leapsThen(1 / 2, ["E4", "C4"]);

    it("offers the chord before behind the new chord from the leap", () => {
      expect(
        offeredBehind(appoggiaturas).chords.map((each) => [
          chordId(each.chord),
          each.start,
          each.end,
        ]),
      ).toEqual([["C", 1, 2]]);
    });

    it("leaves the chords preferred as they were", () => {
      expect(
        offeredBehind(appoggiaturas).snapshot.rankings.Chord?.best.map(
          (each) => each.id,
        ),
      ).toEqual([
        "chord:0:C",
        "chord:1-2:Dm",
        "chord:2:C",
        "chord:3:G7",
        "chord:5:C",
      ]);
    });
  });

  it("offers nothing where the notes leapt to move on by leap", () => {
    expect(offeredBehind(leapsThen(1 / 2, ["A4", "F4"])).chords).toEqual([]);
  });

  it("offers nothing where the notes leapt to step into the chord more than a beat later", () => {
    expect(offeredBehind(leapsThen(3 / 4, ["E4", "C4"])).chords).toEqual([]);
  });
});
