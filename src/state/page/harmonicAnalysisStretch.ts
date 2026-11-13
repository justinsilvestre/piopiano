/**
 * The stretch of a piece the analysis page draws: a run of written measures around the cursor, short enough to draw quickly.
 * The score sheet counts the steps and measures of what it draws from 0, so times in the piece are what tie the two together.
 */
import {
  type TimedMeasure,
  TOLERANCE,
} from "#state/harmonicAnalysis/position.ts";
import type { Step } from "#state/score/step.ts";

/** The positions in the score, from 0, of the first and the last measure drawn. */
export type Stretch = Readonly<{ firstMeasure: number; lastMeasure: number }>;

/** How many measures a stretch holds, and how many lie between the starts of neighboring stretches. */
const LENGTH = 16;
const ADVANCE = 12;
/** How many measures of the stretch lie before the cursor's measure at least, unless the piece begins sooner. */
const CONTEXT = 2;

/**
 * The stretch to draw while the cursor is in the given measure. Neighboring stretches overlap,
 * so the cursor's measure always has two measures on each side of it, except at the ends of the piece.
 */
export function stretchAround(
  measureIndex: number,
  measureCount: number,
): Stretch {
  let turn = Math.max(0, Math.floor((measureIndex - CONTEXT) / ADVANCE));
  // A stretch that already reaches the end of the piece takes in the measures a further one would start at.
  while (turn > 0 && (turn - 1) * ADVANCE + LENGTH >= measureCount) turn -= 1;
  const firstMeasure = turn * ADVANCE;
  return {
    firstMeasure,
    lastMeasure: Math.min(firstMeasure + LENGTH, measureCount) - 1,
  };
}

/** The part of the piece a stretch covers, in whole notes. */
export function timeSpanOf(
  measures: readonly TimedMeasure[],
  { firstMeasure, lastMeasure }: Stretch,
): Readonly<{ start: number; end: number }> {
  const first = measures[firstMeasure];
  const last = measures[lastMeasure];
  return {
    start: first?.start ?? 0,
    end: last === undefined ? 0 : last.start + last.length,
  };
}

/** The time in the piece of each of the given steps of a drawn stretch, as the score sheet reports its steps. */
export function timesOf(
  measures: readonly TimedMeasure[],
  stretch: Stretch,
  steps: readonly Step[],
): readonly number[] {
  return steps.map((step) => {
    const measure = measures[stretch.firstMeasure + step.measureIndex];
    return (measure?.start ?? 0) + step.timestamp - step.measureStart;
  });
}

/**
 * What the score sheet reports once it has drawn a score: for each position its cursor takes, the horizontal position in pixels,
 * the position of its measure in the drawn score from 0, and its time within that measure in whole notes; and the score's width.
 * The cursor passes over notes that are not printed, so it can take fewer positions than the score has steps.
 */
export type Placed = Readonly<{
  lefts: readonly number[];
  measureIndexes: readonly number[];
  offsets: readonly number[];
  width: number;
}>;

/** A stretch with its notation, and where it was drawn, once the score sheet has reported that. */
export type Sheet = Readonly<{
  stretch: Stretch;
  musicXml: string;
  drawn: Drawn | undefined;
}>;

/** Where a stretch was drawn: the time in the piece and the horizontal position, in pixels, of each position of the cursor, and its width. */
export type Drawn = Readonly<{
  times: readonly number[];
  lefts: readonly number[];
  width: number;
}>;

/** Where a stretch was drawn, with the times in the piece of what the score sheet reports by measure. */
export function drawnFrom(
  measures: readonly TimedMeasure[],
  stretch: Stretch,
  placed: Placed,
): Drawn {
  return {
    times: placed.lefts.map((_, position) => {
      const index =
        stretch.firstMeasure + (placed.measureIndexes[position] ?? 0);
      return (measures[index]?.start ?? 0) + (placed.offsets[position] ?? 0);
    }),
    lefts: placed.lefts,
    width: placed.width,
  };
}

/** The position to put the cursor of a drawn stretch on for a time in the piece: the last one at or before it, or the first. */
export function cursorIndexAt(times: readonly number[], time: number): number {
  return Math.max(0, firstAfter(times, time + TOLERANCE) - 1);
}

/** The horizontal position of a time in the piece: that of the first step drawn at or after it, or the right edge. */
export function leftAt(drawn: Drawn, time: number): number {
  const step = firstAfter(drawn.times, time - TOLERANCE);
  return drawn.lefts[step] ?? drawn.width;
}

/** The position of the first of the ascending times that is later than a time, or their number if none is. */
function firstAfter(times: readonly number[], time: number): number {
  let low = 0;
  let high = times.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if ((times[middle] ?? 0) > time) high = middle;
    else low = middle + 1;
  }
  return low;
}
