import { describe, expect, it } from "vitest";
import { measureStartsIn } from "#state/page/harmonicAnalysisMeasureStarts.ts";

const evenMeter = {
  firstMeasureNumber: 1,
  measureLength: 1,
  beatLength: 0.25,
  length: 3,
};

const pickupMeter = {
  ...evenMeter,
  firstMeasureNumber: 0,
  length: 2.25,
  measures: [
    { number: 0, start: 0, length: 0.25 },
    { number: 1, start: 0.25, length: 1 },
    { number: 2, start: 1.25, length: 1 },
  ],
};

describe("measureStartsIn", () => {
  it("numbers measures of the same length from the first", () => {
    expect(measureStartsIn(evenMeter, undefined)).toEqual([
      { number: 1, start: 0 },
      { number: 2, start: 1 },
      { number: 3, start: 2 },
    ]);
  });

  it("numbers the measures listed, a pickup among them", () => {
    expect(measureStartsIn(pickupMeter, undefined)).toEqual([
      { number: 0, start: 0 },
      { number: 1, start: 0.25 },
      { number: 2, start: 1.25 },
    ]);
  });

  it("places a pickup listed from its downbeat where the passage begins", () => {
    expect(
      measureStartsIn(
        {
          ...pickupMeter,
          measures: [{ number: 0, start: -0.75, length: 1 }],
        },
        undefined,
      ),
    ).toEqual([{ number: 0, start: 0 }]);
  });

  it("keeps only the measures that begin within the stretch drawn", () => {
    expect(measureStartsIn(evenMeter, { start: 0.5, end: 2 })).toEqual([
      { number: 2, start: 1 },
    ]);
  });
});
