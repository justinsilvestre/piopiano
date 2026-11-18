import type { Meter } from "#state/harmonicAnalysis/position.ts";
import type { Stretch } from "#state/page/harmonicAnalysisStretch.ts";

/** A measure's number and where it begins, in whole notes from the start of the passage. */
export type MeasureStart = Readonly<{ number: number; start: number }>;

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
    return meter.measures.map(({ number, start }) => ({
      number,
      start: Math.max(0, start),
    }));
  const count = Math.ceil(meter.length / meter.measureLength);
  return Array.from({ length: count }, (_, index) => ({
    number: meter.firstMeasureNumber + index,
    start: index * meter.measureLength,
  }));
}
