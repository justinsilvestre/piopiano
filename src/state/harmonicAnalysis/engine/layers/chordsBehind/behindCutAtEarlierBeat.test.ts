import { describe, expect, it } from "vitest";
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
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

/** The live chords offered behind others by the rule, by name and start, at the end of the passage. */
function cutAtEarlierBeat(events: readonly TestEvent[]) {
  const snapshot = snapshotsOf(events).at(-1) as Snapshot;
  return [...snapshot.hypotheses.values()].flatMap((each) =>
    each.kind === "Chord" &&
    isLive(each) &&
    (each.behind?.reasons ?? []).some(
      (reason) => reason.rule === "cutAtEarlierBeat",
    )
      ? [[chordId(each.chord), each.start]]
      : [],
  );
}

/** D major for half a measure, then F♯3 struck on the downbeat under A4, then C5 on the second beat, then G: D7 heard from the downbeat over its own bass. */
const seventhOverItsBass: readonly TestEvent[] = [
  {
    at: 1 / 2,
    notes: [left("D3", 1 / 2), right("F#4", 1 / 2), right("A4", 1 / 2)],
  },
  { at: 1, notes: [left("F#3", 1 / 2), right("A4", 1 / 2)] },
  { at: 5 / 4, notes: [right("C5", 1 / 4)] },
  {
    at: 3 / 2,
    notes: [left("G3", 1 / 2), right("G4", 1 / 2), right("B4", 1 / 2)],
  },
];

describe("behindCutAtEarlierBeat", () => {
  describe("where a chord is heard from the downbeat over notes the chord before also holds", () => {
    it("offers the chord before from the downbeat up to where the new chord first sounded", () => {
      expect(cutAtEarlierBeat(seventhOverItsBass)).toContainEqual(["D", 1]);
    });
  });
});
