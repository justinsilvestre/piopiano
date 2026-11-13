import { describe, expect, it } from "vitest";
import { note, step } from "#state/fixtures.ts";
import { commonTimeMeasures } from "#state/harmonicAnalysis/authoring.ts";
import {
  cursorIndexAt,
  drawnFrom,
  leftAt,
  stretchAround,
  timeSpanOf,
  timesOf,
} from "#state/page/harmonicAnalysisStretch.ts";

describe("stretchAround", () => {
  it("draws a short piece whole", () => {
    expect(stretchAround(5, 8)).toEqual({ firstMeasure: 0, lastMeasure: 7 });
  });

  it("starts with the first sixteen measures of a long piece", () => {
    expect(stretchAround(0, 100)).toEqual({ firstMeasure: 0, lastMeasure: 15 });
  });

  it("keeps the stretch while two measures still follow the cursor's", () => {
    expect(stretchAround(13, 100)).toEqual({
      firstMeasure: 0,
      lastMeasure: 15,
    });
  });

  it("moves on once fewer than two measures follow the cursor's", () => {
    expect(stretchAround(14, 100)).toEqual({
      firstMeasure: 12,
      lastMeasure: 27,
    });
  });

  it("ends the last stretch with the piece", () => {
    expect(stretchAround(99, 100)).toEqual({
      firstMeasure: 84,
      lastMeasure: 99,
    });
  });

  it("starts no new stretch when the one before already reaches the end", () => {
    expect(stretchAround(26, 27)).toEqual({
      firstMeasure: 12,
      lastMeasure: 26,
    });
  });
});

describe("timeSpanOf", () => {
  it("runs from the start of the first measure to the end of the last", () => {
    expect(
      timeSpanOf(commonTimeMeasures(40), { firstMeasure: 12, lastMeasure: 27 }),
    ).toEqual({ start: 12, end: 28 });
  });
});

describe("timesOf", () => {
  it("places each drawn step by its measure in the piece and its time within the measure", () => {
    const drawnSteps = [0, 0.5, 1.25].map((time, index) => ({
      ...step(index, time, [note("RightHand", 60)]),
      measureIndex: Math.floor(time),
    }));
    expect(
      timesOf(
        commonTimeMeasures(40),
        { firstMeasure: 12, lastMeasure: 27 },
        drawnSteps,
      ),
    ).toEqual([12, 12.5, 13.25]);
  });
});

describe("drawnFrom", () => {
  it("places each stop of the cursor by its measure in the piece and its time within the measure", () => {
    const placed = {
      lefts: [40, 90, 150],
      measureIndexes: [0, 0, 1],
      offsets: [0, 0.5, 0.25],
      width: 200,
    };
    expect(
      drawnFrom(
        commonTimeMeasures(40),
        { firstMeasure: 12, lastMeasure: 27 },
        placed,
      ).times,
    ).toEqual([12, 12.5, 13.25]);
  });
});

describe("cursorIndexAt", () => {
  const times = [12, 12.5, 13];

  it("finds the step drawn at a time", () => {
    expect(cursorIndexAt(times, 12.5)).toBe(1);
  });

  it("stays on the step before a time at which nothing is drawn", () => {
    expect(cursorIndexAt(times, 12.75)).toBe(1);
  });

  it("stays on the first step for a time before the stretch", () => {
    expect(cursorIndexAt(times, 3)).toBe(0);
  });

  it("stays on the last step for a time after the stretch", () => {
    expect(cursorIndexAt(times, 40)).toBe(2);
  });
});

describe("leftAt", () => {
  const drawn = { times: [12, 12.5, 13], lefts: [40, 90, 150], width: 200 };

  it("gives the position of the step drawn at a time", () => {
    expect(leftAt(drawn, 12.5)).toBe(90);
  });

  it("gives the position of the next step for a time at which nothing is drawn", () => {
    expect(leftAt(drawn, 12.75)).toBe(150);
  });

  it("gives the right edge for a time after the last step", () => {
    expect(leftAt(drawn, 14)).toBe(200);
  });

  it("gives the first step's position for a time before the stretch", () => {
    expect(leftAt(drawn, 3)).toBe(40);
  });
});
