import { describe, expect, it } from "vitest";
import { commonTimeMeasures } from "#state/harmonicAnalysis/authoring.ts";
import {
  label,
  measureIndexAt,
  measuresLabel,
  spanLabel,
  type TimedMeasure,
} from "#state/harmonicAnalysis/position.ts";

const meter = commonTimeMeasures(8);

/** A quarter-note pickup, a measure of 4/4, then two measures of 6/8. */
const mixed: readonly TimedMeasure[] = [
  { number: 0, start: 0, length: 0.25, beatLength: 0.25, countedFrom: 0.75 },
  { number: 1, start: 0.25, length: 1, beatLength: 0.25, countedFrom: 0 },
  { number: 2, start: 1.25, length: 0.75, beatLength: 0.375, countedFrom: 0 },
  { number: 3, start: 2, length: 0.75, beatLength: 0.375, countedFrom: 0 },
];

describe("label", () => {
  it("names the measure and the beat of a time", () => {
    expect(label(meter, 2.25)).toBe("Measure 3, beat 2");
  });

  it("writes a time halfway through a beat with a half", () => {
    expect(label(meter, 0.375)).toBe("Measure 1, beat 2½");
  });

  it("counts the beats of a pickup as the last of a full measure", () => {
    expect(label(mixed, 0)).toBe("The pickup, beat 4");
  });

  it("counts beats by the meter of the measure the time falls in", () => {
    expect(label(mixed, 2.375)).toBe("Measure 3, beat 2");
  });
});

describe("measureIndexAt", () => {
  it("finds the measure a time falls in when measures differ in length", () => {
    expect(measureIndexAt(mixed, 1.5)).toBe(2);
  });

  it("puts a time on a barline in the measure that begins there", () => {
    expect(measureIndexAt(mixed, 1.25)).toBe(2);
  });

  it("puts a time past the end in the last measure", () => {
    expect(measureIndexAt(mixed, 9)).toBe(3);
  });
});

describe("spanLabel", () => {
  it("names whole measures by their numbers", () => {
    expect(spanLabel(meter, { start: 0, end: 3 })).toBe("Measures 1–3");
  });

  it("names a single whole measure", () => {
    expect(spanLabel(meter, { start: 3, end: 4 })).toBe("Measure 4");
  });

  it("names a single beat", () => {
    expect(spanLabel(meter, { start: 5.75, end: 6 })).toBe("Measure 6, beat 4");
  });

  it("names a note shorter than a beat by where it starts", () => {
    expect(spanLabel(meter, { start: 2.125, end: 2.25 })).toBe(
      "Measure 3, beat 1½",
    );
  });

  it("names several beats of one measure", () => {
    expect(spanLabel(meter, { start: 6.5, end: 7 })).toBe(
      "Measure 7, beats 3–4",
    );
  });

  it("names a span that starts partway through a measure and runs over the barline", () => {
    expect(spanLabel(meter, { start: 5.75, end: 8 })).toBe(
      "Measure 6, beat 4 to measure 8",
    );
  });

  it("names whole measures of different lengths by their numbers", () => {
    expect(spanLabel(mixed, { start: 0.25, end: 2 })).toBe("Measures 1–2");
  });

  it("names a span that begins with the pickup", () => {
    expect(spanLabel(mixed, { start: 0, end: 1.25 })).toBe(
      "The pickup to measure 1",
    );
  });
});

describe("measuresLabel", () => {
  it("names the one measure a span lies in", () => {
    expect(measuresLabel(meter, { start: 6.25, end: 6.5 })).toBe("m. 7");
  });

  it("names the first and last measures of a longer span", () => {
    expect(measuresLabel(meter, { start: 5.75, end: 8 })).toBe("mm. 6–8");
  });

  it("names a span that begins with the pickup", () => {
    expect(measuresLabel(mixed, { start: 0, end: 1.25 })).toBe("pickup–m. 1");
  });
});
