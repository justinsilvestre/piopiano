import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import type {
  Meter,
  UnplayedMeasure,
} from "#state/harmonicAnalysis/position.ts";
import type { Placement } from "#state/page/harmonicAnalysis/harmonicAnalysis.ts";
import {
  firstEventFrom,
  onsetsOf,
} from "#state/page/harmonicAnalysis/onsets.ts";
import { scoreStepOf } from "#state/page/harmonicAnalysis/scoreSteps.ts";
import type { Stretch } from "#state/page/harmonicAnalysis/stretch.ts";

/** A measure's name, as its number or as "24b" for a second ending, and where it begins, in whole notes from the start of the passage. */
export type MeasureStart = Readonly<{ name: string; start: number }>;

/** The measures that begin within the stretch drawn, or all the measures of the passage when the stretch is unknown, in order. A pickup begins where the passage does. */
export function measureStartsIn(
  meter: Meter & Readonly<{ length: number }>,
  stretch: Stretch | undefined,
): readonly MeasureStart[] {
  return allMeasureStarts(meter).filter(
    ({ start }) =>
      stretch === undefined || (start >= stretch.start && start < stretch.end),
  );
}

function allMeasureStarts(
  meter: Meter & Readonly<{ length: number }>,
): readonly MeasureStart[] {
  if (meter.measures !== undefined)
    return meter.measures.map(({ number, start, name }) => ({
      name: name ?? String(number),
      start: Math.max(0, start),
    }));
  const count = Math.ceil(meter.length / meter.measureLength);
  return Array.from({ length: count }, (_, index) => ({
    name: String(meter.firstMeasureNumber + index),
    start: index * meter.measureLength,
  }));
}

/**
 * The measures the passage leaves unplayed whose music the score draws between two measures it plays, such as a first ending,
 * each by its name and the left edge, in pixels, of the first of its notes drawn. Those before a measure outside the stretch drawn are left out.
 */
export function unplayedMeasuresIn(
  analysis: Analysis,
  placement: Placement,
  stretch: Stretch | undefined,
): readonly Readonly<{ name: string; left: number }>[] {
  return (analysis.unplayedMeasures ?? []).flatMap((measure) => {
    const isInStretch =
      stretch === undefined ||
      (measure.before >= stretch.start && measure.before < stretch.end);
    const left = isInStretch
      ? unplayedLeftOf(analysis, placement, measure)
      : undefined;
    return left === undefined ? [] : [{ name: measure.name, left }];
  });
}

/** The left edge of the first step of the score drawn after the last note heard before the measure and before the first note heard after it. */
function unplayedLeftOf(
  analysis: Analysis,
  placement: Placement,
  measure: UnplayedMeasure,
): number | undefined {
  const after = firstEventFrom(onsetsOf(analysis), measure.before);
  if (after === 0 || after >= analysis.events.length) return undefined;
  const [stepBefore, stepAfter] = [after - 1, after].map((event) =>
    scoreStepOf(analysis, event),
  ) as [number, number];
  const [leftBefore, leftAfter] = [stepBefore, stepAfter].map(
    (step) => placement.lefts[step] ?? 0,
  ) as [number, number];
  const lefts = placement.lefts
    .slice(stepBefore + 1, stepAfter)
    .filter((left) => left > leftBefore && left < leftAfter);
  return lefts.length === 0 ? undefined : Math.min(...lefts);
}
