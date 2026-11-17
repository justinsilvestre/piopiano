/**
 * Numbers a score's measures by their position in the score rather than by the numbers the score prints, which are often irregular.
 * The numbering follows harmonic analyses of the When in Rome corpus: the two parts of a measure split across a barline share one number,
 * the endings of a repeat take the number of the first, and a pickup is numbered 0.
 */
import { isPickup, type Measure, nominalLength } from "#state/score/measure.ts";

/** Where a measure of the score begins, and how long it is, in whole notes. */
export type MeasureSpan = Readonly<{ start: number; length: number }>;

/**
 * A measure of the score, by its position as written, with the number it is given and the span of the whole measure that number names.
 * A pickup's span begins before the measure itself, so that its beats are counted back from where it ends.
 */
export type NumberedMeasure = Readonly<{
  index: number;
  number: number;
  span: MeasureSpan;
}>;

const TOLERANCE = 1e-6;

/**
 * The numbering of the measures, given in written order with only the last of each set of endings,
 * so that the measures after an ending are numbered as if the earlier endings were not written.
 * The first measure is numbered 0 when `hasMeasureZero` is true, as is usual for a pickup, and 1 otherwise.
 * The caller decides, since some scores write a pickup as a full measure that begins with rests.
 */
export function numberedMeasuresOf(
  measures: readonly Measure[],
  hasMeasureZero: boolean,
): readonly NumberedMeasure[] {
  const firstNumber = hasMeasureZero ? 0 : 1;
  const numbered: NumberedMeasure[] = [];
  let isSecondPart = false;
  measures.forEach((measure, position) => {
    const before = measures[position - 1];
    const previous = numbered.at(-1);
    isSecondPart =
      !isSecondPart &&
      before !== undefined &&
      previous !== undefined &&
      completes(before, measure);
    if (isSecondPart && previous !== undefined)
      numbered.push({ ...previous, index: measure.index });
    else
      numbered.push({
        index: measure.index,
        number: previous === undefined ? firstNumber : previous.number + 1,
        span: spanOf(measure, position === 0),
      });
  });
  return numbered;
}

/** The spans of the measures by the experts' number, the first part's span for a split measure. */
export function measureSpansByNumber(
  measures: readonly NumberedMeasure[],
): ReadonlyMap<number, MeasureSpan> {
  const spans = new Map<number, MeasureSpan>();
  for (const each of measures)
    if (!spans.has(each.number)) spans.set(each.number, each.span);
  return spans;
}

/** Whether the measure is the second part of a measure split across a barline: both parts short, together no longer than one measure. */
function completes(first: Measure, second: Measure): boolean {
  return (
    isPickup(first) &&
    isPickup(second) &&
    first.length + second.length <= nominalLength(first) + TOLERANCE
  );
}

function spanOf(measure: Measure, isFirst: boolean): MeasureSpan {
  const length = nominalLength(measure);
  const start =
    isFirst && isPickup(measure)
      ? measure.start + measure.length - length
      : measure.start;
  return { start, length };
}
