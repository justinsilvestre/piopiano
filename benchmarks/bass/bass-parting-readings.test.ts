import { describe, expect, it } from "vitest";
import { type MeasureSpan, placeLabels } from "../references/place-labels";
import { readRomanText } from "../references/read-roman-text";
import { bassPartingReadingsOf } from "./bass-parting-readings";

const SPANS = new Map<number, MeasureSpan>([[1, { start: 0, length: 1 }]]);
const LABELS = placeLabels(readRomanText("m1 C: I6"), SPANS);
const PASSAGE = { onsets: [0, 0.25, 0.5, 0.75], beats: [0.25], spans: SPANS };

describe("bassPartingReadingsOf", () => {
  it("counts the time one expert names a chord and its bass", () => {
    expect(
      bassPartingReadingsOf(undefined, LABELS, [], PASSAGE).bassPartings.shared,
    ).toBe(1);
  });

  it("lists no places where there are no snapshots", () => {
    expect(
      bassPartingReadingsOf(undefined, LABELS, [], PASSAGE).bassPartingPlaces,
    ).toHaveLength(0);
  });
});
