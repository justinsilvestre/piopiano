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

/** The given tonic and subdominant chords, then the given octave alone for a measure, then the tonic again. */
const octaveAfterIV = (
  [tonic, subdominant]: readonly (readonly string[])[],
  octave: readonly string[],
): readonly TestEvent[] => [
  struck(0, 1, tonic as readonly string[]),
  struck(1, 1, subdominant as readonly string[]),
  { at: 2, notes: octave.map((name) => right(name, 1)) },
  struck(3, 1, tonic as readonly string[]),
];

const C_MAJOR = [
  ["C3", "E4", "G4", "C5"],
  ["F3", "F4", "A4", "C5"],
];
const A_MINOR = [
  ["A2", "E4", "A4", "C5"],
  ["D3", "F4", "A4", "D5"],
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
          each.behind?.rule === "loneLeadingTone",
      )
      .map((each) => snapshot.likelihoods.get(each.id) ?? 0),
  );
}

describe("behindLoneLeadingTone", () => {
  describe("over a B octave alone after IV in C major, which the ranking hears as vii° itself", () => {
    it("offers no copy of vii°", () => {
      expect(
        likelihoodBehind(octaveAfterIV(C_MAJOR, ["B3", "B4"]), 2, "B°"),
      ).toBe(0);
    });
  });

  describe("over a D octave alone after IV in C major", () => {
    it("offers nothing", () => {
      expect(
        likelihoodBehind(octaveAfterIV(C_MAJOR, ["D4", "D5"]), 2, "B°"),
      ).toBe(0);
    });
  });

  describe("over a G♯ octave alone after iv in A minor", () => {
    it("offers vii° on the raised seventh degree, half as likely", () => {
      expect(
        likelihoodBehind(octaveAfterIV(A_MINOR, ["G#3", "G#4"]), 2, "G♯°"),
      ).toBe(0.5);
    });
  });
});
