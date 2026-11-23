/**
 * How much of each row of readings is drawn: the top rows, where the likeliest readings lie, with the rest folded away until the user opens the row,
 * so that every row fits under the score at once on a common screen.
 */
import type { Layer } from "#state/harmonicAnalysis/analysis.ts";
import type { Lane } from "#state/page/harmonicAnalysisTimeline.ts";

/** A row of readings as drawn: its rows and bars once folded, how many bars the fold leaves out, and whether the user has opened it. */
export type FoldedLane = Lane &
  Readonly<{
    hiddenCount: number;
    /** Whether the row is drawn whole because the user opened it, and so can be folded again. */
    isOpened: boolean;
  }>;

/**
 * How many rows of bars a row of readings shows until the user opens it: the likeliest reading and its two nearest rivals, as a closer look first lists three readings.
 * In a short window, such as a laptop's, it shows the likeliest reading and its nearest rival, so that every row still fits under the score.
 * The numbers are a choice for the screen.
 */
export function rowsShownFolded(isWindowShort: boolean): number {
  return isWindowShort ? 2 : 3;
}

/**
 * The lanes as drawn, given the layers whose rows the user has opened and how many rows of bars a folded lane shows.
 * A lane always shows the chosen reading's bar.
 */
export function foldedLanes(
  lanes: readonly Lane[],
  opened: ReadonlySet<Layer>,
  rowsShown: number,
): readonly FoldedLane[] {
  return lanes.map((lane) => {
    const isLong = lane.rowCount > rowsShown;
    const isOpened = isLong && opened.has(lane.layer);
    const rowCount = isOpened ? lane.rowCount : foldedRowCount(lane, rowsShown);
    return {
      ...lane,
      rowCount,
      bars: lane.bars.filter((bar) => bar.row < rowCount),
      hiddenCount: lane.bars.filter((bar) => bar.row >= rowCount).length,
      isOpened,
    };
  });
}

/** The rows a folded lane draws: the top ones, and down to the chosen reading's bar where it lies lower. */
function foldedRowCount(lane: Lane, rowsShown: number): number {
  const chosenRows = lane.bars
    .filter((bar) => bar.emphasis === "Chosen")
    .map((bar) => bar.row + 1);
  return Math.min(lane.rowCount, Math.max(rowsShown, ...chosenRows));
}
