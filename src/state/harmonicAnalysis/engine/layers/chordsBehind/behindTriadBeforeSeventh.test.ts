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

/** A line of eighth notes in the right hand from the given time. */
const line = (at: number, names: readonly string[]): readonly TestEvent[] =>
  names.map((name, index) => ({
    at: at + index / 8,
    notes: [right(name, 1 / 8)],
  }));

/**
 * I, IV, V⁷ and I in C major, the last I struck on the third beat over its bass, then a line falling from its root through the note a step below:
 * with B♭, the line adds the seventh that makes the tonic V⁷/IV, and F major follows; with B, the line passes through the leading tone.
 */
const tonicThenLine = (step: string): readonly TestEvent[] => [
  struck(0, 1 / 4, ["C3", "E4", "G4", "C5"]),
  struck(1 / 4, 1 / 4, ["F2", "F4", "A4", "C5"]),
  struck(1 / 2, 1 / 4, ["G2", "D4", "F4", "B4"]),
  struck(3 / 4, 1 / 4, ["C3", "E4", "G4", "C5"]),
  {
    at: 1,
    notes: [left("C3", 1 / 2), right("E4", 1 / 2), right("C5", 1 / 4)],
  },
  ...line(5 / 4, [step, step, "A4", "A4"]),
  struck(7 / 4, 1 / 4, ["F2", "F4", "A4", "C5"]),
];

/** The likelihood at the end of the passage of the live chord from the event given, by chord, offered behind another by this rule. */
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
          each.behind?.rule === "triadBeforeSeventh",
      )
      .map((each) => snapshot.likelihoods.get(each.id) ?? 0),
  );
}

/** I, IV and V⁷ in C major, then an arpeggio over C in sixteenths that reaches B♭ within its first beat, then F major. */
const arpeggioWithSeventh: readonly TestEvent[] = [
  struck(0, 1 / 4, ["C3", "E4", "G4", "C5"]),
  struck(1 / 4, 1 / 4, ["F2", "F4", "A4", "C5"]),
  struck(1 / 2, 1 / 2, ["G2", "D4", "F4", "B4"]),
  { at: 1, notes: [left("C3", 1 / 2), right("E4", 1 / 16)] },
  ...["G4", "Bb4", "C5", "E4", "G4", "Bb4", "C5"].map((name, index) => ({
    at: 1 + (index + 1) / 16,
    notes: [right(name, 1 / 16)],
  })),
  struck(3 / 2, 1 / 2, ["F2", "F4", "A4", "C5"]),
];

/** I and IV in C major, then V struck over its bass, with a line falling from its root that adds the seventh, then I. */
const dominantThenSeventh: readonly TestEvent[] = [
  struck(0, 1 / 4, ["C3", "E4", "G4", "C5"]),
  struck(1 / 4, 1 / 4, ["F2", "F4", "A4", "C5"]),
  {
    at: 1 / 2,
    notes: [left("G2", 1 / 2), right("B3", 1 / 2), right("G4", 1 / 4)],
  },
  ...line(3 / 4, ["F4", "F4"]),
  struck(1, 1 / 2, ["C3", "E4", "G4", "C5"]),
];

describe("behindTriadBeforeSeventh", () => {
  describe("over a tonic whose root falls to B♭ after it begins", () => {
    it("offers the tonic triad behind V⁷/IV, half as likely", () => {
      expect(likelihoodBehind(tonicThenLine("Bb4"), 3, "C")).toBe(0.5);
    });
  });

  describe("over an arpeggio that reaches the seventh within its first beat", () => {
    it("offers no triad behind V⁷/IV", () => {
      expect(likelihoodBehind(arpeggioWithSeventh, 3, "C")).toBe(0);
    });
  });

  describe("over a V whose root falls to its seventh after it begins", () => {
    it("offers no triad behind V⁷, which names the same harmony", () => {
      expect(likelihoodBehind(dominantThenSeventh, 2, "G")).toBe(0);
    });
  });
});
