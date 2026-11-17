import { describe, expect, it } from "vitest";
import { piecePassageOf } from "#state/harmonicAnalysis/piecePassage.ts";
import { asPickup, bar, measuresOf, stepsOf } from "#state/measureFixtures.ts";

const piece = { id: "minuet", title: "Minuet", composer: "Petzold" };

/** A measure with two notes, on the first and third beats. */
const twoNotes = bar([
  [0, [60]],
  [2, [64]],
]);

const scoreOf = (bars: readonly (typeof twoNotes)[]) => ({
  musicXml: "<score-partwise/>",
  steps: stepsOf(bars),
  measures: measuresOf(bars),
});

const fourMeasures = scoreOf([twoNotes, twoNotes, twoNotes, twoNotes]);

/** The same four measures played with the first two repeated, as a performance plays them. */
const repeated = {
  ...fourMeasures,
  steps: [0, 1, 2, 3, 0, 1, 2, 3, 4, 5, 6, 7].map((written, index) => ({
    ...(fourMeasures.steps[written] as (typeof fourMeasures.steps)[number]),
    index,
  })),
};

describe("piecePassageOf", () => {
  it("names the passage after the piece, so that its analysis can be told from another's", () => {
    expect(piecePassageOf(piece, fourMeasures).name).toBe("minuet");
  });

  it("hears every measure of the piece", () => {
    expect(piecePassageOf(piece, fourMeasures).steps).toHaveLength(8);
  });

  it("says which measures it covers", () => {
    expect(piecePassageOf(piece, fourMeasures).excerpt).toBe("Measures 1 to 4");
  });

  it("hears a repeated passage once", () => {
    expect(piecePassageOf(piece, repeated).steps).toHaveLength(8);
  });

  it("draws each event where the score shows it on its first time through", () => {
    expect(piecePassageOf(piece, repeated).scoreSteps).toEqual([
      0, 1, 2, 3, 8, 9, 10, 11,
    ]);
  });

  it("numbers a pickup 0", () => {
    const withPickup = scoreOf([asPickup(1, bar([[0, [67]]])), twoNotes]);
    expect(
      piecePassageOf(piece, withPickup).measures.map((each) => each.number),
    ).toEqual([0, 1]);
  });

  it("measures time from the first note of the passage", () => {
    const withPickup = scoreOf([asPickup(1, bar([[0, [67]]])), twoNotes]);
    expect(piecePassageOf(piece, withPickup).measures[1]).toEqual({
      number: 1,
      start: 0.25,
      length: 1,
    });
  });
});
