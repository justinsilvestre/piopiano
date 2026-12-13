/**
 * Reads the steps and measures that the extraction threads write as JSON, checking that they have the shape the app reads today,
 * so that a file kept from an older version of the extraction is refused rather than read as music in which nothing sounds.
 */
import { z } from "zod";
import type { Measure } from "#state/score/measure.ts";
import type { Step } from "#state/score/step.ts";

const spelling = z.looseObject({ letter: z.string(), alter: z.number() });
const keySignature = z.looseObject({ fifths: z.number() });
const timeSignature = z.looseObject({
  beats: z.number(),
  beatType: z.number(),
});

const note = z.looseObject({
  midi: z.number(),
  hand: z.string(),
  durationWholeNotes: z.number(),
  tiedFromPrevious: z.boolean(),
  spelling,
  voice: z.number(),
  value: z.string(),
  dots: z.number(),
  articulations: z.array(z.unknown()),
  graceMidis: z.array(z.number()),
  octaveShift: z.number(),
  isSpread: z.boolean(),
});

const rest = z.looseObject({
  hand: z.string(),
  durationWholeNotes: z.number(),
  value: z.string(),
  dots: z.number(),
  wholeMeasure: z.boolean(),
});

const step = z.looseObject({
  index: z.number(),
  measureIndex: z.number(),
  measureNumber: z.number(),
  timestamp: z.number(),
  measureStart: z.number(),
  beatLength: z.number(),
  bpm: z.number(),
  keySignature,
  timeSignature,
  clefs: z.looseObject({ upper: z.string(), lower: z.string() }),
  notes: z.array(note),
  rests: z.array(rest),
  marksTempoChange: z.boolean(),
  marksDynamic: z.boolean(),
});

const measure = z.looseObject({
  index: z.number(),
  number: z.number(),
  start: z.number(),
  length: z.number(),
  timeSignature,
  keySignature,
  barline: z.string(),
  startsRepeat: z.boolean(),
  endsRepeat: z.boolean(),
});

/**
 * Reads a list of steps as the extraction threads write it, where a value the app leaves undefined is written as null
 * so that its field is kept. Each null is read back as undefined.
 */
export function extractedSteps() {
  // The schema checks the fields the readers rely on; the others are taken as the extraction wrote them.
  return extractedListOf(step).transform(
    (items) => items as unknown as readonly Step[],
  );
}

/** Reads a list of measures as the extraction threads write it, as `extractedSteps` does steps. */
export function extractedMeasures() {
  return extractedListOf(measure).transform(
    (items) => items as unknown as readonly Measure[],
  );
}

/** Whether the text is an extraction, with steps and measures in the shape the app reads today. */
export function isExtraction(text: string): boolean {
  try {
    const { steps, measures } = JSON.parse(text);
    return (
      extractedSteps().safeParse(steps).success &&
      extractedMeasures().safeParse(measures).success
    );
  } catch {
    return false;
  }
}

function extractedListOf<Item extends z.ZodType>(item: Item) {
  return z.preprocess(withUndefined, z.array(item));
}

function withUndefined(value: unknown): unknown {
  if (value === null) return undefined;
  if (Array.isArray(value)) return value.map(withUndefined);
  if (typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, field]) => [key, withUndefined(field)]),
  );
}
