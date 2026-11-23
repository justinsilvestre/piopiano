/**
 * How much of each row of readings is drawn: the top rows, where the likeliest readings lie, with the rest folded away until the user opens the row,
 * so that every row fits under the score at once on a common screen.
 */
import type { Layer } from "#state/harmonicAnalysis/analysis.ts";
import { linesOf } from "#state/page/harmonicAnalysisLineRows.ts";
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
 * The lanes as drawn, given the layers whose rows the user has opened, how many rows of bars a folded lane shows,
 * and how many lines each lane drawn by lines has had at the notes stopped on, so that it keeps its height.
 * A lane always shows the chosen reading's bar.
 * The groups and phrases rows fold by line (see `harmonicAnalysisLines.ts`): they show their first lines, as many as they have up to the rows shown,
 * so that a row with no form or other division to show is shorter rather than filled with less likely bars.
 */
export function foldedLanes(
  lanes: readonly Lane[],
  opened: ReadonlySet<Layer>,
  rowsShown: number,
  linesKept: ReadonlyMap<Layer, number>,
): readonly FoldedLane[] {
  return lanes.map((lane) => {
    const isByLine = LAYERS_FOLDED_BY_LINE.includes(lane.layer);
    const { drawn, height } = isByLine
      ? rowsByLine(lane, rowsShown, linesKept.get(lane.layer) ?? 0)
      : { drawn: Math.min(lane.rowCount, rowsShown), height: 0 };
    const rows = Math.max(drawn, ...chosenRowsOf(lane));
    const isLong = isByLine
      ? lane.bars.some((bar) => bar.row >= rows)
      : lane.rowCount > rowsShown;
    const isOpened = isLong && opened.has(lane.layer);
    return {
      ...lane,
      rowCount: isOpened
        ? lane.rowCount
        : Math.min(lane.rowCount, Math.max(rows, height)),
      bars: isOpened ? lane.bars : lane.bars.filter((bar) => bar.row < rows),
      hiddenCount: isOpened
        ? 0
        : lane.bars.filter((bar) => bar.row >= rows).length,
      isOpened,
    };
  });
}

const LAYERS_FOLDED_BY_LINE: readonly Layer[] = ["Group", "Phrase"];

/** For a lane drawn by lines, the rows of bars its fold draws and the rows it keeps for lines it had before, given the rows shown and the lines kept. */
function rowsByLine(
  lane: Lane,
  rowsShown: number,
  linesKept: number,
): Readonly<{ drawn: number; height: number }> {
  return {
    drawn: Math.min(linesOf(lane.bars), rowsShown),
    height: Math.min(linesKept, rowsShown),
  };
}

/** The rows down to each chosen reading's bar, which a folded lane always shows. */
function chosenRowsOf(lane: Lane): readonly number[] {
  return lane.bars
    .filter((bar) => bar.emphasis === "Chosen")
    .map((bar) => bar.row + 1);
}
