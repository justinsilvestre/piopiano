import { describe, expect, it } from "vitest";
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import type {
  TestEvent,
  TestNote,
} from "#state/harmonicAnalysis/observations/passageForTest.ts";

const right = (name: string, length: number): TestNote => ({ name, length });
const left = (name: string, length: number): TestNote => ({
  name,
  length,
  hand: "LeftHand",
});

/**
 * The label of each live melody or inner-voice hypothesis, with the number of notes it holds.
 * A bass note just struck is weighed only at the next event, so passages end with one more event.
 */
function linesOf(events: readonly TestEvent[]): readonly string[] {
  const snapshot = snapshotsOf(events).at(-1) as Snapshot;
  return [...snapshot.hypotheses.values()].flatMap((each) =>
    each.kind === "Line" && (each.status === "Open" || each.status === "Ended")
      ? [`${each.label} ${each.noteIds.length}`]
      : [],
  );
}

describe("melody and inner-voice hypotheses heard by the engine", () => {
  it("hear an Alberti bass's notes above its lowest as an inner voice under the melody", () => {
    const alberti = ["C3", "G3", "E3", "G3"].map((name, index) => ({
      at: index / 8,
      notes: [left(name, 1 / 8), ...(index === 0 ? [right("C5", 1 / 2)] : [])],
    }));
    const ending = { at: 0.5, notes: [right("C5", 1 / 4)] };
    expect(linesOf([...alberti, ending])).toEqual([
      "Melody 2",
      "Inner voice 3",
    ]);
  });

  it("hear the notes of an Alberti bass above the chord's real bass as an inner voice, wherever the bass path takes them", () => {
    const alberti = ["A3", "D4", "C4", "D4", "A3", "D4", "C4", "D4"].map(
      (name, index) => ({
        at: index / 8,
        notes: [left(name, 1 / 8), ...(index === 0 ? [right("F#5", 1)] : [])],
      }),
    );
    const ending = { at: 1, notes: [right("G5", 1 / 4), left("G3", 1 / 4)] };
    expect(linesOf([...alberti, ending])).toEqual([
      "Melody 2",
      "Inner voice 3",
      "Inner voice 3",
    ]);
  });

  it("hear the accompaniment under a resting melody as an inner voice, not as the melody", () => {
    const events: readonly TestEvent[] = [
      { at: 0, notes: [right("G4", 1 / 4), left("G2", 1 / 4)] },
      { at: 0.25, notes: [left("G3", 1 / 8)] },
      { at: 0.375, notes: [left("B3", 1 / 8)] },
      { at: 0.5, notes: [right("C5", 1 / 4), left("C3", 1 / 4)] },
      { at: 0.75, notes: [right("C5", 1 / 4)] },
    ];
    expect(linesOf(events)).toContain("Inner voice 2");
  });
});
