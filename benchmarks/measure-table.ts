/** The measures of a passage as a list, so that a report read from `summary.json` can name any time by measure and beat. */
import type { MeasureSpan } from "./place-labels.ts";
import { placeOf } from "./time-place.ts";

/** Each measure's number, where it starts and how long it is in whole notes, and the length of its beat. */
export type MeasureTable = readonly Readonly<{
  measure: number;
  start: number;
  length: number;
  beat: number;
}>[];

/** The table of the measures, each with the beat of the first step from its start, as the parting places of the per-piece reports take it. */
export function measureTableOf(
  spans: ReadonlyMap<number, MeasureSpan>,
  steps: readonly Readonly<{ timestamp: number; beatLength: number }>[],
): MeasureTable {
  return [...spans].map(([measure, span]) => ({
    measure,
    start: span.start,
    length: span.length,
    beat:
      steps.find((step) => step.timestamp >= span.start - TOLERANCE)
        ?.beatLength ?? 0.25,
  }));
}

/** The measure and beat of the time, as the per-piece reports write them. */
export function whereInTable(table: MeasureTable, time: number): string {
  const spans = new Map(table.map((each) => [each.measure, each]));
  const holding = table.find(
    (each) =>
      each.start <= time + TOLERANCE &&
      time < each.start + each.length - TOLERANCE,
  );
  return placeOf(time, spans, holding?.beat ?? 0.25);
}

/** The time in whole notes of a place written as the per-piece reports write it, such as "m24 b2.5", or undefined where the table has no such measure. */
export function timeInTable(
  table: MeasureTable,
  where: string,
): number | undefined {
  const found = /^m(-?\d+) b([\d.]+)$/.exec(where);
  const measure = table.find((each) => each.measure === Number(found?.[1]));
  if (found === null || measure === undefined) return undefined;
  return measure.start + (Number(found[2]) - 1) * measure.beat;
}

const TOLERANCE = 1e-6;
