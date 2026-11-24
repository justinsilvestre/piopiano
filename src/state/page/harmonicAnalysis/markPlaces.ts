/**
 * Where a bar's marks are drawn, so that each stays on its own bar: a mark inside the bar stands where its beginning is,
 * one before the bar over a free stretch of the bar's line reaches on to the bar's start,
 * and one whose place lies under another bar of that line is drawn at its own bar's start instead, saying that the bar may begin earlier.
 */
import type { Mark } from "#state/page/harmonicAnalysis/marks.ts";

export type PlacedMark = Mark &
  Readonly<{
    /** Where the mark is drawn, in whole notes. */
    drawnAt: number;
    /** For a mark before its bar over a free stretch, the bar's start, up to which the mark reaches. */
    reachesTo?: number;
    /** For a mark drawn at its bar's start in place of where it stands for, how many such marks come before it there. */
    earlierIndex?: number;
  }>;

type Stretch = Readonly<{ start: number; end: number; row: number }>;

/** The marks of a bar placed on the bar's line, given the other bars drawn in its row. */
export function marksPlaced(
  marks: readonly Mark[],
  bar: Stretch,
  others: readonly Stretch[],
): readonly PlacedMark[] {
  const isCovered = (time: number) =>
    others.some(
      (other) =>
        other.row === bar.row &&
        other.start <= time &&
        other.end > time &&
        other.start < bar.start,
    );
  let earlier = 0;
  return marks.map((mark) => {
    if (mark.time >= bar.start) return { ...mark, drawnAt: mark.time };
    if (!isCovered(mark.time))
      return { ...mark, drawnAt: mark.time, reachesTo: bar.start };
    earlier += 1;
    return {
      ...mark,
      drawnAt: bar.start,
      earlierIndex: earlier - 1,
      sentence: mark.sentenceEarlier,
    };
  });
}
