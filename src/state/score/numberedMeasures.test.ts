import { describe, expect, it } from "vitest";
import {
  asPickup,
  bar,
  measuresOf,
  withEnding,
} from "#state/measureFixtures.ts";
import { numberedMeasuresOf } from "#state/score/numberedMeasures.ts";

const plain = bar([[0, [60]]]);

const numbersOf = (bars: readonly (typeof plain)[]) =>
  numberedMeasuresOf(measuresOf(bars), false).map((each) => each.number);

describe("numberedMeasuresOf", () => {
  it("numbers the measures in order from 1", () => {
    expect(numbersOf([plain, plain, plain])).toEqual([1, 2, 3]);
  });

  it("numbers a pickup 0 where the analyses label a measure 0", () => {
    expect(
      numberedMeasuresOf(measuresOf([asPickup(1, plain), plain]), true).map(
        (each) => each.number,
      ),
    ).toEqual([0, 1]);
  });

  it("numbers a full first measure 0 where the analyses label a measure 0", () => {
    expect(
      numberedMeasuresOf(measuresOf([plain, plain]), true).map(
        (each) => each.number,
      ),
    ).toEqual([0, 1]);
  });

  it("gives the two parts of a measure split across a barline one number", () => {
    expect(
      numbersOf([plain, asPickup(3, plain), asPickup(1, plain), plain]),
    ).toEqual([1, 2, 2, 3]);
  });

  it("counts a pickup that opens the piece as a measure of its own", () => {
    expect(numbersOf([asPickup(1, plain), plain])).toEqual([1, 2]);
  });

  it("numbers on from a last ending as if the earlier endings were not written", () => {
    const measures = measuresOf([
      plain,
      withEnding(1, plain),
      withEnding(2, plain),
      plain,
    ]);
    const written = measures.filter((each) => each.index !== 1);
    expect(
      numberedMeasuresOf(written, false).map((each) => each.number),
    ).toEqual([1, 2, 3]);
  });

  describe("spans", () => {
    it("lets a pickup's measure begin before the piece, so that its beats are counted from the measure's end", () => {
      expect(
        numberedMeasuresOf(measuresOf([asPickup(1, plain), plain]), true)[0]
          ?.span,
      ).toEqual({ start: -0.75, length: 1 });
    });

    it("begins a split measure where its first part begins", () => {
      expect(
        numberedMeasuresOf(
          measuresOf([plain, asPickup(3, plain), asPickup(1, plain)]),
          false,
        )[2]?.span,
      ).toEqual({ start: 1, length: 1 });
    });

    it("begins a short last measure where it begins", () => {
      expect(
        numberedMeasuresOf(measuresOf([plain, asPickup(3, plain)]), false)[1]
          ?.span,
      ).toEqual({ start: 1, length: 1 });
    });
  });
});
