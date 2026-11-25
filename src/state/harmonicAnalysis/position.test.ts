import { describe, expect, it } from "vitest";
import {
  beatName,
  beatOfMeasureLabel,
  label,
  measuresLabel,
  spanLabel,
  timeOf,
  withBeatsWritten,
} from "#state/harmonicAnalysis/position.ts";

const meter = { firstMeasureNumber: 1, measureLength: 1, beatLength: 0.25 };

describe("label", () => {
  it("names the measure and the beat of a time", () => {
    expect(label(meter, 2.25)).toBe("Measure 3, beat 2");
  });

  it("writes a time halfway through a beat with a half", () => {
    expect(label(meter, 0.375)).toBe("Measure 1, beat 2½");
  });

  it("writes a time a quarter of the way through a beat with a quarter", () => {
    expect(label(meter, 0.0625)).toBe("Measure 1, beat 1¼");
  });

  it("writes a time three quarters of the way through a beat with three quarters", () => {
    expect(label(meter, 0.1875)).toBe("Measure 1, beat 1¾");
  });

  it("writes a time two thirds of the way through a dotted beat with two thirds", () => {
    const compound = {
      firstMeasureNumber: 1,
      measureLength: 1.5,
      beatLength: 0.375,
    };
    expect(label(compound, 0.25)).toBe("Measure 1, beat 1⅔");
  });

  it("writes a time five sixths of the way through a beat with five sixths", () => {
    expect(label(meter, 5 / 24)).toBe("Measure 1, beat 1⅚");
  });

  it("writes a time a sixth of the way through a beat with a sixth", () => {
    expect(label(meter, 1 / 24)).toBe("Measure 1, beat 1⅙");
  });

  it("writes a time three eighths of the way through a beat with three eighths", () => {
    expect(label(meter, 3 / 32)).toBe("Measure 1, beat 1⅜");
  });
});

describe("beatName", () => {
  it("writes a beat given as a long decimal with its fraction", () => {
    expect(beatName(2.6666666666666665)).toBe("2⅔");
  });

  it("writes a whole beat as a number", () => {
    expect(beatName(3)).toBe("3");
  });
});

describe("withBeatsWritten", () => {
  it("writes a beat a sentence gives in hundredths with its fraction", () => {
    expect(
      withBeatsWritten("The C in measure 157, beat 1.83 is a neighbor tone."),
    ).toBe("The C in measure 157, beat 1⅚ is a neighbor tone.");
  });

  it("leaves a beat with no fraction to write as it is", () => {
    expect(withBeatsWritten("measure 2, beat 1.1")).toBe("measure 2, beat 1.1");
  });
});

describe("beatOfMeasureLabel", () => {
  it("names the beat, then the measure, of a time", () => {
    expect(beatOfMeasureLabel(meter, 2.5)).toBe("beat 3 of measure 3");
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

describe("label, in a passage whose measures are listed", () => {
  /** A measure 0 of one beat before the first full measure, as a pickup is numbered. */
  const withPickup = {
    ...meter,
    firstMeasureNumber: 0,
    measures: [
      { number: 0, start: 0, length: 0.25 },
      { number: 1, start: 0.25, length: 1 },
      { number: 2, start: 1.25, length: 1 },
    ],
  };

  it("counts a pickup's beats back from the barline after it", () => {
    expect(label(withPickup, 0)).toBe("Measure 0, beat 4");
  });

  it("finds a full measure by where it starts", () => {
    expect(label(withPickup, 1.5)).toBe("Measure 2, beat 2");
  });
});

describe("timeOf", () => {
  const withPickup = {
    ...meter,
    firstMeasureNumber: 0,
    measures: [
      { number: 0, start: 0, length: 0.25 },
      { number: 1, start: 0.25, length: 1 },
    ],
  };

  it("finds the time of a measure and beat", () => {
    expect(timeOf(withPickup, 1, 3)).toBe(0.75);
  });

  it("finds the time of a measure and beat where the measures are all alike", () => {
    expect(timeOf(meter, 2, 1)).toBe(1);
  });
});

describe("label, in a passage of many listed measures", () => {
  const many = {
    ...meter,
    measures: Array.from({ length: 900 }, (_, index) => ({
      number: index + 1,
      start: index * 0.75,
      length: 0.75,
    })),
  };

  it("finds a measure far into the passage by where it starts", () => {
    expect(label(many, 600 * 0.75 + 0.25)).toBe("Measure 601, beat 2");
  });

  it("finds the last measure", () => {
    expect(label(many, 899 * 0.75)).toBe("Measure 900, beat 1");
  });

  it("counts a time a hair before a barline as on it", () => {
    expect(
      measuresLabel(many, { start: 3 * 0.75 - 1 / 2048, end: 3 * 0.75 + 0.25 }),
    ).toBe("m. 4");
  });
});

describe("label, in a passage with a second ending", () => {
  const withEnding = {
    ...meter,
    measures: [
      { number: 23, start: 0, length: 1 },
      { number: 24, start: 1, length: 1, name: "24b" },
    ],
  };

  it("names a time in the second ending by the ending's name", () => {
    expect(label(withEnding, 1.25)).toBe("Measure 24b, beat 2");
  });

  it("names a span into the second ending by the ending's name", () => {
    expect(spanLabel(withEnding, { start: 0.75, end: 1.5 })).toBe(
      "Measure 23, beat 4 to measure 24b, beat 2",
    );
  });
});
