/** Places an expert's labels in time, so that each can be matched with the events of the passage it covers. */
import type { MeasureSpan } from "#state/score/numberedMeasures.ts";
import type { ExpertLabel, RomanText } from "./read-roman-text.ts";

export type { MeasureSpan };

/** A label with the time it begins and the time the next label begins, or the passage ends, in whole notes. */
export type PlacedLabel = ExpertLabel &
  Readonly<{ onset: number; end: number }>;

/** The labels in the given measures, by measure number, placed in time, with beats counted in the time signature of each label's measure. Labels in other measures are left out. */
export function placeLabels(
  { beatLength, meters, labels }: RomanText,
  measures: ReadonlyMap<number, MeasureSpan>,
): readonly PlacedLabel[] {
  const beatAt = (measure: number) =>
    beatLengthAt({ beatLength, meters }, measure);
  const onsets = labels.flatMap((label) => {
    const measure = measures.get(label.measure);
    return measure === undefined
      ? []
      : [
          {
            label,
            onset: measure.start + (label.beat - 1) * beatAt(label.measure),
          },
        ];
  });
  const passageEnd = Math.max(
    ...[...measures.values()].map((measure) => measure.start + measure.length),
  );
  return onsets.map(({ label, onset }, index) => ({
    ...label,
    onset,
    end: onsets[index + 1]?.onset ?? passageEnd,
  }));
}

/** The length of a beat in the measure, in whole notes, in the time signature the analysis gives it. */
export function beatLengthAt(
  { beatLength, meters }: Pick<RomanText, "beatLength" | "meters">,
  measure: number,
): number {
  return (
    meters.filter((meter) => meter.fromMeasure <= measure).at(-1)?.beatLength ??
    beatLength
  );
}
