import { describe, expect, it } from "vitest";
import {
  extractedMeasures,
  extractedSteps,
  isExtraction,
} from "./extracted-score.ts";

const note = {
  midi: 60,
  hand: "right",
  durationWholeNotes: 0.25,
  tiedFromPrevious: false,
  spelling: { letter: "C", alter: 0 },
  voice: 1,
  value: "quarter",
  dots: 0,
  tuplet: null,
  articulations: [],
  ornament: null,
  graceMidis: [],
  octaveShift: 0,
  isSpread: false,
  tremolo: null,
};

const step = {
  index: 0,
  measureIndex: 0,
  measureNumber: 1,
  timestamp: 0,
  measureStart: 0,
  beatLength: 0.25,
  bpm: 120,
  keySignature: { fifths: 0, mode: "major" },
  timeSignature: { beats: 4, beatType: 4 },
  clefs: { upper: "treble", lower: "bass" },
  notes: [note],
  rests: [
    {
      hand: "left",
      durationWholeNotes: 1,
      value: "whole",
      dots: 0,
      wholeMeasure: true,
    },
  ],
  marksTempoChange: false,
  marksDynamic: false,
};

const measure = {
  index: 0,
  number: 1,
  start: 0,
  length: 1,
  timeSignature: { beats: 4, beatType: 4 },
  keySignature: { fifths: 0, mode: "major" },
  barline: "Single",
  startsRepeat: false,
  endsRepeat: false,
  ending: null,
};

/** The step with its one note written in the format used before 13 November 2026, with `duration` for `durationWholeNotes`. */
const { durationWholeNotes: _, ...oldNote } = { ...note, duration: 0.25 };
const oldStep = { ...step, notes: [oldNote] };

describe("extractedSteps", () => {
  it("reads steps in the present shape", () => {
    expect(extractedSteps().safeParse([step]).success).toBe(true);
  });

  it("reads a null as undefined", () => {
    expect(extractedSteps().parse([step])[0]?.notes[0]?.tuplet).toBe(undefined);
  });

  it("refuses a note without its length in whole notes", () => {
    expect(extractedSteps().safeParse([oldStep]).success).toBe(false);
  });

  it("refuses a step without its time", () => {
    const { timestamp: _, ...untimed } = step;
    expect(extractedSteps().safeParse([untimed]).success).toBe(false);
  });
});

describe("extractedMeasures", () => {
  it("reads measures in the present shape", () => {
    expect(extractedMeasures().safeParse([measure]).success).toBe(true);
  });

  it("refuses a measure without its time signature", () => {
    const { timeSignature: _, ...unsigned } = measure;
    expect(extractedMeasures().safeParse([unsigned]).success).toBe(false);
  });
});

describe("isExtraction", () => {
  it("accepts an extraction in the present shape", () => {
    expect(
      isExtraction(JSON.stringify({ steps: [step], measures: [measure] })),
    ).toBe(true);
  });

  it("refuses an extraction in an older shape", () => {
    expect(
      isExtraction(JSON.stringify({ steps: [oldStep], measures: [measure] })),
    ).toBe(false);
  });

  it("refuses text that is not JSON", () => {
    expect(isExtraction("{")).toBe(false);
  });
});
