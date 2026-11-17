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
    expect(piecePassageOf(piece, fourMeasures, 100).passage.name).toBe(
      "minuet",
    );
  });

  it("hears every measure of a short piece", () => {
    expect(piecePassageOf(piece, fourMeasures, 100).passage.steps).toHaveLength(
      8,
    );
  });

  it("says which measures it covers", () => {
    expect(piecePassageOf(piece, fourMeasures, 100).passage.excerpt).toBe(
      "Measures 1 to 4",
    );
  });

  it("hears a repeated passage once", () => {
    expect(piecePassageOf(piece, repeated, 100).passage.steps).toHaveLength(8);
  });

  it("draws each event where the score shows it on its first time through", () => {
    expect(piecePassageOf(piece, repeated, 100).passage.scoreSteps).toEqual([
      0, 1, 2, 3, 8, 9, 10, 11,
    ]);
  });

  describe("when the piece has more events than the limit", () => {
    const cut = piecePassageOf(piece, fourMeasures, 5);

    it("ends at the last whole measure within the limit", () => {
      expect(cut.passage.steps).toHaveLength(4);
    });

    it("lists only the measures it covers", () => {
      expect(cut.passage.measures.map((each) => each.number)).toEqual([1, 2]);
    });

    it("tells the piece's last measure", () => {
      expect(cut.lastMeasureOfPiece).toBe(4);
    });
  });

  it("keeps the first measure even when it alone has more events than the limit", () => {
    expect(piecePassageOf(piece, fourMeasures, 1).passage.steps).toHaveLength(
      2,
    );
  });

  it("numbers a pickup 0", () => {
    const withPickup = scoreOf([asPickup(1, bar([[0, [67]]])), twoNotes]);
    expect(
      piecePassageOf(piece, withPickup, 100).passage.measures.map(
        (each) => each.number,
      ),
    ).toEqual([0, 1]);
  });

  it("measures time from the first note of the passage", () => {
    const withPickup = scoreOf([asPickup(1, bar([[0, [67]]])), twoNotes]);
    expect(piecePassageOf(piece, withPickup, 100).passage.measures[1]).toEqual({
      number: 1,
      start: 0.25,
      length: 1,
    });
  });
});
