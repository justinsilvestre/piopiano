import { describe, expect, it } from "vitest";
import { lasting, note, step } from "#state/fixtures.ts";
import { alignmentOf, isClearlyAligned } from "./label-fit";
import type { MeasureSpan } from "./place-labels";
import { readRomanText } from "./read-roman-text";

const SPANS = new Map<number, MeasureSpan>([
  [1, { start: 0, length: 1 }],
  [2, { start: 1, length: 1 }],
  [3, { start: 2, length: 1 }],
]);

/** C, G, and F major triads struck in measures 1 to 3. */
const STEPS = [
  [60, 64, 67],
  [55, 59, 62],
  [53, 57, 60],
].map((midis, measure) =>
  step(
    measure * 4,
    measure,
    midis.map((midi) => note("RightHand", midi)),
  ),
);

const alignment = (text: string) =>
  alignmentOf(readRomanText(text), SPANS, STEPS);

describe("alignmentOf", () => {
  it("gives the share of the labels' time during which two tones of the chord labelled sound", () => {
    expect(alignment("m1 C: I\nm2 V\nm3 iii").fit).toBeCloseTo(2 / 3);
  });

  it("counts the notes still held from earlier events as sounding", () => {
    const arpeggio = [
      step(0, 0, [lasting(1, "RightHand", 60)]),
      step(1, 0.25, [lasting(0.75, "RightHand", 64)]),
    ];
    const oneMeasure = new Map([[1, { start: 0, length: 1 }]]);
    expect(
      alignmentOf(readRomanText("m1 C: I"), oneMeasure, arpeggio).fit,
    ).toBe(0.75);
  });

  it("asks only for the root of a chord labelled for less than a beat", () => {
    expect(alignment("m1 C: I b4 vi\nm2 V\nm3 IV").fit).toBe(1);
  });

  it("gives the best share with every label moved a measure earlier or later", () => {
    expect(alignment("m2 C: I\nm3 V\nm4 IV").shifted).toBe(1);
  });
});

describe("isClearlyAligned", () => {
  it("accepts an analysis that fits much better where it stands", () => {
    expect(isClearlyAligned({ fit: 0.3, shifted: 0.15 })).toBe(true);
  });

  it("refuses one that fits about as well moved by a measure", () => {
    expect(isClearlyAligned({ fit: 0.3, shifted: 0.28 })).toBe(false);
  });

  it("refuses one that hardly fits at all", () => {
    expect(isClearlyAligned({ fit: 0.2, shifted: 0.02 })).toBe(false);
  });
});
