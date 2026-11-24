/** Lays an analysis's labels on a timeline from its measures, beats, and time signatures alone, without the score. */
import type { ExpertLabel, Meter, RomanText } from "./read-roman-text.ts";

/** A label with where it begins and ends, in whole notes from the start of measure 0. */
export type TimedLabel = ExpertLabel & Readonly<{ start: number; end: number }>;

/**
 * The labels in order of time, each lasting until the next begins and the last until the end of its measure,
 * and where each measure begins, by measure number from 0, with one more entry for the end of the last measure.
 */
export type Timeline = Readonly<{
  labels: readonly TimedLabel[];
  measureStarts: readonly number[];
}>;

/**
 * The analysis's timeline. Every measure, including a measure 0 that holds only an upbeat, is counted as long as its time signature says,
 * so that two analyses of the same piece fall on the same timeline. Where two labels share a time, the later one written is kept.
 */
export function timelineOf({ meters, labels }: RomanText): Timeline {
  const lastMeasure = Math.max(0, ...labels.map((label) => label.measure));
  const measureStarts = measureStartsOf(meters, lastMeasure + 1);
  const placed = labels
    .map((label) => ({
      ...label,
      start: startOf(label, meters, measureStarts),
    }))
    .sort((one, other) => one.start - other.start);
  const kept = placed.filter(
    (label, index) => (placed[index + 1]?.start ?? Infinity) > label.start,
  );
  const end = measureStarts[lastMeasure + 1] ?? 0;
  return {
    labels: kept.map((label, index) => ({
      ...label,
      end: kept[index + 1]?.start ?? end,
    })),
    measureStarts,
  };
}

/** The measure whose span holds the time: the last measure that begins at or before it. */
export function measureAt(timeline: Timeline, time: number): number {
  const after = timeline.measureStarts.findIndex(
    (start) => start > time + 1e-9,
  );
  return after < 0 ? timeline.measureStarts.length - 2 : after - 1;
}

function measureStartsOf(meters: readonly Meter[], count: number): number[] {
  const starts = [0];
  for (let measure = 0; measure < count; measure++)
    starts.push(
      (starts[measure] ?? 0) + meterAt(meters, measure).measureLength,
    );
  return starts;
}

function startOf(
  label: ExpertLabel,
  meters: readonly Meter[],
  measureStarts: readonly number[],
): number {
  const { beatLength } = meterAt(meters, label.measure);
  return (measureStarts[label.measure] ?? 0) + (label.beat - 1) * beatLength;
}

function meterAt(meters: readonly Meter[], measure: number): Meter {
  return (
    meters.filter((meter) => meter.fromMeasure <= measure).at(-1) ??
    meters[0] ?? { fromMeasure: 0, measureLength: 1, beatLength: 0.25 }
  );
}
