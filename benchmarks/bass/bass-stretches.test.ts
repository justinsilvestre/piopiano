import { describe, expect, it } from "vitest";
import { comparedSpansOf } from "../analysts/analyst-comparison";
import { expertTimelineOf } from "../references/expert-timeline";
import { type MeasureSpan, placeLabels } from "../references/place-labels";
import { readRomanText } from "../references/read-roman-text";
import {
  sharedBassStretchesOfLabels,
  sharedBassStretchesOfSpans,
} from "./bass-stretches";

const SPANS = new Map<number, MeasureSpan>([[1, { start: 0, length: 1 }]]);

const placed = (text: string) => placeLabels(readRomanText(text), SPANS);

const ofTwo = (one: string, other: string) =>
  sharedBassStretchesOfSpans(
    comparedSpansOf(
      expertTimelineOf(placed(one), SPANS),
      expertTimelineOf(placed(other), SPANS),
    ),
  );

describe("sharedBassStretchesOfSpans", () => {
  it("lists the time two experts name the same chord over the same bass", () => {
    expect(ofTwo("m1 C: I6", "m1 C: I6")).toHaveLength(1);
  });

  it("leaves out the time they name the same chord over different basses", () => {
    expect(ofTwo("m1 C: I6", "m1 C: I")).toHaveLength(0);
  });

  it("leaves out the time they name different chords", () => {
    expect(ofTwo("m1 C: I6", "m1 C: IV6")).toHaveLength(0);
  });

  it("leaves out the time a figure does not settle the bass", () => {
    expect(ofTwo("m1 C: V754", "m1 C: V754")).toHaveLength(0);
  });

  it("gives the member in the bass", () => {
    expect(ofTwo("m1 C: I6", "m1 C: I6")[0]?.inversion).toBe(1);
  });

  it("gives the time of the stretch", () => {
    expect(
      ofTwo("m1 C: I6", "m1 C: I6").map(({ onset, end }) => [onset, end]),
    ).toEqual([[0, 1]]);
  });

  it("puts the reading in words with the numeral and the key", () => {
    expect(ofTwo("m1 C: I6", "m1 C: I6")[0]?.reading).toBe("I6 in C major");
  });

  it("puts both numerals in the words where the experts write the chord differently", () => {
    expect(ofTwo("m1 C: V65", "m1 C: V653")[0]?.reading).toBe(
      "V65 / V653 in C major",
    );
  });
});

describe("sharedBassStretchesOfLabels", () => {
  it("lists a label whose figure settles the bass", () => {
    expect(sharedBassStretchesOfLabels(placed("m1 C: I6"))).toHaveLength(1);
  });

  it("leaves out a label whose figure does not settle the bass", () => {
    expect(sharedBassStretchesOfLabels(placed("m1 C: V754"))).toHaveLength(0);
  });

  it("puts the reading in words with the numeral and the key", () => {
    expect(sharedBassStretchesOfLabels(placed("m1 C: I6"))[0]?.reading).toBe(
      "I6 in C major",
    );
  });
});
