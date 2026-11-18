import { describe, expect, it } from "vitest";
import { keyForTest } from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { EmbellishmentHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { pedalPoint } from "#state/harmonicAnalysis/patterns/embellishment.ts";
import { pedalFiguresOf } from "./pedal-figures";

/** Events a quarter note apart over four measures of a whole note each. */
const ONSETS = Array.from({ length: 16 }, (_, index) => index / 4);
const SCORE = {
  spans: new Map(
    Array.from({ length: 4 }, (_, index) => [
      index + 1,
      { start: index, length: 1 },
    ]),
  ),
  beatLengthAt: () => 0.25,
};

const tone: EmbellishmentHypothesis = {
  ...keyForTest("pedal", [4, 8]),
  kind: "Embellishment",
  layer: "Melody",
  pattern: pedalPoint,
  noteId: 1,
  role: "Pedal",
  beforeMidi: 43,
};

/** The pedal tone is heard only once the third measure has begun. */
const snapshots = ONSETS.map((_, event) => ({
  hypotheses: new Map(event < 9 ? [] : [["pedal", tone] as const]),
  likelihoods: new Map<string, number>(),
  rankings: {},
}));

const ON_G = { pitchClass: 7, start: 1, end: 2, measure: 2 };

const figures = (others: readonly (typeof ON_G)[]) =>
  pedalFiguresOf(
    [
      { name: "DT", pedals: [ON_G] },
      { name: "DCML", pedals: others },
    ],
    snapshots,
    { onsets: ONSETS, minutes: 0.5 },
    SCORE,
  );

describe("pedalFiguresOf", () => {
  it("counts a pedal both experts mark once", () => {
    expect(figures([{ ...ON_G, start: 1.5 }]).references).toHaveLength(1);
  });

  it("finds a pedal the other expert does not mark one expert's", () => {
    expect(figures([{ ...ON_G, pitchClass: 0 }]).references[0]?.agreement).toBe(
      "OneExpert",
    );
  });

  it("finds the pedal named at the time, a measure after it ends", () => {
    expect(figures([]).references[0]?.atTheTime).toBe("Named");
  });

  it("says where the pedal begins and on which pitch", () => {
    expect(figures([]).references[0]?.where).toBe("m2 b1 on G");
  });

  it("lists no pedal tone where an expert marks the pedal", () => {
    expect(figures([]).falseInHindsight).toEqual([]);
  });
});
