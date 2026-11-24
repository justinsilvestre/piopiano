/** Names the place of a time in the score as the experts number it: its measure and its beat. */
import type { MeasureSpan } from "./place-labels.ts";

const TOLERANCE = 1e-6;

/** The measure and beat, from 1, of the time in whole notes, given the span of each measure and the length of a beat. */
export function placeOf(
  time: number,
  spans: ReadonlyMap<number, MeasureSpan>,
  beatLength: number,
): string {
  const found = [...spans].find(
    ([, span]) =>
      span.start <= time + TOLERANCE &&
      time < span.start + span.length - TOLERANCE,
  );
  if (found === undefined) return `at ${time.toFixed(2)} whole notes`;
  const [measure, span] = found;
  const beat = (time - span.start) / beatLength + 1;
  return `m${measure} b${Number(beat.toFixed(2))}`;
}
