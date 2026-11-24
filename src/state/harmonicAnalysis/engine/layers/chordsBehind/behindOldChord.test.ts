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

/** The live chords offered behind others at the end of the passage. */
function offeredBehind(events: readonly TestEvent[]) {
  const snapshot = snapshotsOf(events).at(-1) as Snapshot;
  const chords = [...snapshot.hypotheses.values()].filter(
    (each): each is ChordHypothesis =>
      each.kind === "Chord" &&
      isLive(each) &&
      each.behind?.rule === "oldChordThroughBeat",
  );
  return { snapshot, chords };
}

/**
 * A C-major triad for half a measure, then on the downbeat the bass and inner note given, with the C above struck again as a suspension
 * that falls to B a sixteenth later, then D and a C-major triad again.
 */
const suspensionOver = (bass: string, inner: string): readonly TestEvent[] => [
  {
    at: 1 / 2,
    notes: [left("C3", 1 / 2), right("E4", 1 / 2), right("G4", 1 / 2)],
  },
  {
    at: 1,
    notes: [left(bass, 1 / 2), right(inner, 1 / 2), right("C5", 1 / 16)],
  },
  { at: 17 / 16, notes: [right("B4", 7 / 16)] },
  { at: 5 / 4, notes: [right("D5", 1 / 4)] },
  {
    at: 3 / 2,
    notes: [left("C3", 1 / 2), right("E4", 1 / 2), right("G4", 1 / 2)],
  },
];

describe("behindOldChord", () => {
  describe("where a suspension over a bass of the chord before delays the new chord's third within the beat", () => {
    const suspension = suspensionOver("G2", "G4");

    it("offers the chord before behind the new chord from the beat to the suspension's resolution", () => {
      expect(
        offeredBehind(suspension).chords.map((each) => [
          chordId(each.chord),
          each.start,
          each.end,
        ]),
      ).toEqual([["C", 1, 2]]);
    });

    it("offers it half as likely as the new chord", () => {
      const { snapshot, chords } = offeredBehind(suspension);
      expect(snapshot.likelihoods.get(chords[0]?.id ?? "")).toBe(0.5);
    });

    it("leaves the chords preferred as they were", () => {
      expect(
        offeredBehind(suspension).snapshot.rankings.Chord?.best.map(
          (each) => each.id,
        ),
      ).toEqual(["chord:0-1:C", "chord:1:G", "chord:4:C"]);
    });

    it("names it over the bass heard at the beat, its fifth", () => {
      expect(
        offeredBehind(suspension).chords[0]?.basses.map((each) => each.member),
      ).toEqual([2]);
    });
  });

  it("offers nothing where a note struck at the beat outside the chord before does not resolve within the beat", () => {
    expect(offeredBehind(suspensionOver("G2", "D4")).chords).toEqual([]);
  });

  it("offers nothing over a bass that is not a member of the chord before", () => {
    expect(offeredBehind(suspensionOver("B2", "G4")).chords).toEqual([]);
  });
});
