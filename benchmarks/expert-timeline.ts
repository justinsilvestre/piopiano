/** Lays an expert's labels, placed on the score's own time, out as a timeline that two experts' analyses can be compared on. */
import type { MeasureSpan, PlacedLabel } from "./place-labels.ts";
import type { Timeline } from "./roman-text-timeline.ts";

/**
 * The timeline of the placed labels. Its measure starts are listed by measure number from 0, with one more entry for the end of the last measure;
 * a number the score lacks takes the start of the number before it, or the first measure's start.
 */
export function expertTimelineOf(
  labels: readonly PlacedLabel[],
  spans: ReadonlyMap<number, MeasureSpan>,
): Timeline {
  const numbers = [...spans.keys()];
  const last = Math.max(0, ...numbers);
  const first = spans.get(Math.min(...numbers))?.start ?? 0;
  const measureStarts: number[] = [];
  for (let number = 0; number <= last; number++)
    measureStarts.push(
      spans.get(number)?.start ?? measureStarts.at(-1) ?? first,
    );
  const lastSpan = spans.get(last);
  measureStarts.push((lastSpan?.start ?? 0) + (lastSpan?.length ?? 0));
  return {
    labels: labels.map((label) => ({
      ...label,
      start: label.onset,
      end: label.end,
    })),
    measureStarts,
  };
}
