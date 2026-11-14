import { describe, expect, it } from "vitest";
import {
  chord,
  contextFor,
  span,
} from "#state/harmonicAnalysis/engine/contextForTest.ts";
import type { TestEvent } from "#state/harmonicAnalysis/observations/passageForTest.ts";
import {
  isPerfect,
  proposedCadences,
} from "#state/harmonicAnalysis/patterns/cadence.ts";

/** A dominant in measure 1 and the tonic on the downbeat of measure 2, in C major. */
const dominantToTonic: readonly TestEvent[] = [
  {
    at: 0,
    notes: [
      { name: "D5", length: 0.5 },
      { name: "G3", length: 0.5, hand: "LeftHand" },
    ],
  },
  {
    at: 0.5,
    notes: [
      { name: "B4", length: 0.5 },
      { name: "G3", length: 0.5, hand: "LeftHand" },
    ],
  },
  {
    at: 1,
    notes: [
      { name: "C5", length: 1 },
      { name: "C3", length: 1, hand: "LeftHand" },
    ],
  },
];
const asVThenI = [span(0, chord("G")), span(2, chord("C"))];

/** A dominant whose melody note ends half a beat early, followed by silence in that line. */
const pauseOnDominant: readonly TestEvent[] = [
  {
    at: 0,
    notes: [
      { name: "C5", length: 0.5 },
      { name: "C3", length: 0.5, hand: "LeftHand" },
    ],
  },
  {
    at: 0.5,
    notes: [
      { name: "B4", length: 0.125 },
      { name: "G2", length: 0.5, hand: "LeftHand" },
    ],
  },
  { at: 0.75, notes: [{ name: "D3", length: 0.25, hand: "LeftHand" }] },
];
const asIThenV = [span(0, chord("C")), span(1, chord("G"))];

describe("proposedCadences", () => {
  it("proposes an authentic cadence as the tonic arrives on a strong beat after the dominant", () => {
    expect(
      proposedCadences(contextFor(dominantToTonic, asVThenI)).map(
        (cadence) => cadence.kind,
      ),
    ).toEqual(["Authentic"]);
  });

  it("proposes a half cadence once a line falls silent on the dominant", () => {
    expect(
      proposedCadences(contextFor(pauseOnDominant, asIThenV)).map(
        (cadence) => cadence.kind,
      ),
    ).toEqual(["Half"]);
  });

  it("proposes nothing on the dominant before any line falls silent", () => {
    expect(proposedCadences(contextFor(pauseOnDominant, asIThenV, 1))).toEqual(
      [],
    );
  });

  it("proposes nothing more on a span that already closes a phrase", () => {
    const context = contextFor(dominantToTonic, asVThenI, 2, [
      { goalStart: 2, arrival: 2, kind: "Authentic" },
    ]);
    expect(proposedCadences(context)).toEqual([]);
  });
});

describe("isPerfect", () => {
  it("holds for root-position chords with the tonic on top", () => {
    expect(isPerfect(contextFor(dominantToTonic, asVThenI), 1)).toBe(true);
  });
});
