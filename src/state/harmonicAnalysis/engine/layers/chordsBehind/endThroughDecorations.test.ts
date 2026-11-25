import { describe, expect, it } from "vitest";
import { endThroughDecorations } from "#state/harmonicAnalysis/engine/layers/chordsBehind/endThroughDecorations.ts";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  stepsOf,
  type TestEvent,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import type { Chord } from "#state/harmonicAnalysis/patterns/chord.ts";

const G7: Chord = {
  root: { letter: "G", alter: 0 },
  quality: "DominantSeventh",
};

/** G and F, then the given note in the melody an eighth later, between beats unless placed otherwise, then the given note after it, then C on the downbeat. */
const passage = (
  decoration: string,
  after: string,
  { at = 0.875 } = {},
): readonly TestEvent[] => [
  {
    at: at - 1 / 8,
    notes: [
      { name: "G3", length: 1 / 8, hand: "LeftHand" },
      { name: "F5", length: 1 / 8 },
    ],
  },
  { at, notes: [{ name: decoration, length: 1 / 16 }] },
  { at: at + 1 / 16, notes: [{ name: after, length: 1 / 16 }] },
  {
    at: 1,
    notes: [
      { name: "C3", length: 1 / 2, hand: "LeftHand" },
      { name: "E5", length: 1 / 2 },
    ],
  },
];

const endOf = (events: readonly TestEvent[], heardTo: number) =>
  endThroughDecorations(heardUpTo(observe(stepsOf(events)), heardTo), G7, 0);

describe("endThroughDecorations", () => {
  it("holds through a neighbour tone between beats, up to the note outside the chord on the downbeat", () => {
    expect(endOf(passage("E5", "F5"), 3)).toBe(3);
  });

  it("ends at a neighbour tone whose line has not gone on yet", () => {
    expect(endOf(passage("E5", "F5"), 1)).toBe(1);
  });

  it("ends at a note outside the chord that leaves by leap", () => {
    expect(endOf(passage("E5", "C5"), 3)).toBe(1);
  });

  it("ends at a neighbour tone struck on the beat", () => {
    expect(endOf(passage("E5", "F5", { at: 0.75 }), 3)).toBe(1);
  });
});
