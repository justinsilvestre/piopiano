import { describe, expect, it } from "vitest";
import {
  label,
  measuresLabel,
  spanLabel,
} from "#state/harmonicAnalysis/position.ts";

const meter = { firstMeasureNumber: 1, measureLength: 1, beatLength: 0.25 };

describe("label", () => {
  it("names the measure and the beat of a time", () => {
    expect(label(meter, 2.25)).toBe("Measure 3, beat 2");
  });

  it("writes a time halfway through a beat with a half", () => {
    expect(label(meter, 0.375)).toBe("Measure 1, beat 2½");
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
});

describe("measuresLabel", () => {
  it("names the one measure a span lies in", () => {
    expect(measuresLabel(meter, { start: 6.25, end: 6.5 })).toBe("m. 7");
  });

  it("names the first and last measures of a longer span", () => {
    expect(measuresLabel(meter, { start: 5.75, end: 8 })).toBe("mm. 6–8");
  });
});
