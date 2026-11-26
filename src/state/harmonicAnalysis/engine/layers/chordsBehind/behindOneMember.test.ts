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

/** I in C major, then a G in the bass under the upper note given, struck on the downbeat, moving to the note given half a beat later, then I. */
const overG = (upper: string, after: string): readonly TestEvent[] => [
  struck(0, 1, I),
  { at: 1, notes: [left("G2", 0.5), right(upper, 0.125)] },
  { at: 1.125, notes: [right(after, 0.375)] },
  { at: 1.5, notes: [left("G3", 0.5), right("D5", 0.5)] },
  struck(2, 1, I),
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
          each.behind?.rule === "oneMember",
      )
      .map((each) => snapshot.likelihoods.get(each.id) ?? 0),
  );
}

/** The likelihood of the likeliest live chord at the end of the passage from the event given, by chord, whether ranked or offered behind another. */
function likelihoodFrom(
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
          chordId(each.chord) === name,
      )
      .map((each) => snapshot.likelihoods.get(each.id) ?? 0),
  );
}

describe("behindOneMember", () => {
  describe("over a G in the bass under an A that falls to G", () => {
    const passage = overG("A4", "G4");

    it("hears V from the downbeat at least half as likely as the chord preferred, as a chord of its own heard from the earlier beat", () => {
      expect(likelihoodFrom(passage, 1, "G")).toBeGreaterThanOrEqual(0.5);
    });
  });

  describe("over a G in the bass under an F that rises to G", () => {
    it("offers V from the downbeat", () => {
      expect(likelihoodBehind(overG("F4", "G4"), 1, "G")).toBe(0.5);
    });
  });

  describe("over a G in the bass under an A that leaps away", () => {
    it("offers nothing from the downbeat", () => {
      expect(likelihoodBehind(overG("A4", "D4"), 1, "G")).toBe(0);
    });
  });

  describe("over a D in the bass under an A, a fifth above it, that falls to G, after I and V in D major", () => {
    it("offers nothing from that beat", () => {
      const passage: readonly TestEvent[] = [
        struck(0, 1, ["D3", "F#4", "A4", "D5"]),
        struck(1, 1, ["A2", "C#4", "E4", "A4"]),
        { at: 2, notes: [left("D3", 0.5), right("A5", 0.125)] },
        { at: 2.125, notes: [right("G5", 0.375)] },
        { at: 2.5, notes: [left("D4", 0.5), right("F#5", 0.5)] },
        struck(3, 1, ["A2", "C#4", "E4", "A4"]),
      ];
      expect(likelihoodBehind(passage, 2, "G")).toBe(0);
    });
  });
});
