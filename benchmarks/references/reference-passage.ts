/** Chooses the passage of a score that the benchmark analyses: the score in written order, from its first measure to a given last one or to its end. */
import type { Measure } from "#state/score/measure.ts";
import {
  type MeasureSpan,
  measureSpansByNumber,
  numberedMeasuresOf,
} from "#state/score/numberedMeasures.ts";
import type { Step } from "#state/score/step.ts";
import { writtenOrderOf } from "#state/score/writtenOrder.ts";

/** The passage's steps, numbered from 0, the span of each of its measures by the number the experts give it, and the number of its last measure. */
export type Passage = Readonly<{
  steps: readonly Step[];
  spans: ReadonlyMap<number, MeasureSpan>;
  lastMeasure: number | undefined;
}>;

/**
 * Where the passage ends: at the measure the experts number `last`, after the first `count` measures, or at the earlier of the two,
 * each left undefined to run to the end of the score; and whether the experts label a measure 0.
 */
export type PassageBounds = Readonly<{
  last: number | undefined;
  count: number | undefined;
  hasMeasureZero: boolean;
}>;

/** The passage of the score, as the extraction gives its steps and measures, up to and including the last measure of the bounds. */
export function passageOf(
  score: Readonly<{ steps: readonly Step[]; measures: readonly Measure[] }>,
  { last, count, hasMeasureZero }: PassageBounds,
): Passage {
  const written = writtenOrderOf(score.steps, score.measures);
  const numbered = numberedMeasuresOf(written.measures, hasMeasureZero);
  const firstNumber = numbered[0]?.number ?? 0;
  const kept = numbered.filter(
    (each) =>
      (last === undefined || each.number <= last) &&
      (count === undefined || each.number < firstNumber + count),
  );
  const indices = new Set(kept.map((each) => each.index));
  return {
    steps: written.steps
      .filter((step) => indices.has(step.measureIndex))
      .map((step, index) => ({ ...step, index })),
    spans: measureSpansByNumber(kept),
    lastMeasure: kept.at(-1)?.number,
  };
}
