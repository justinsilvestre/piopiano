/**
 * How many rows the page keeps under the score: as many as any note the cursor has stood on needs, so that the rows keep their height
 * as the cursor moves back and forth. Only the notes the cursor reaches are counted, since counting every note of a long passage takes long.
 */
import type { Analysis, Layer } from "#state/harmonicAnalysis/analysis.ts";
import { usualRowsNeededAt } from "#state/page/harmonicAnalysisExpected.ts";
import { rowsAndLinesNeededAt } from "#state/page/harmonicAnalysisLanePlacement.ts";
import type { Stretch } from "#state/page/harmonicAnalysisStretch.ts";

/**
 * The rows kept in each lane of readings, the lines kept in each lane drawn by lines (see `harmonicAnalysisLines.ts`),
 * and the rows kept in the row of what notes lead the ear to expect.
 */
export type RowsKept = Readonly<{
  lanes: ReadonlyMap<Layer, number>;
  lines: ReadonlyMap<Layer, number>;
  expected: number;
}>;

export const noRowsKept: RowsKept = {
  lanes: new Map(),
  lines: new Map(),
  expected: 1,
};

/**
 * The rows kept once the cursor stands on the event, given those kept before, while the given reading is chosen, or none is.
 * Where a stretch is given, only the bars over it are counted, so the rows kept are those needed by what has been in view.
 */
export function rowsKeptAt(
  analysis: Analysis,
  eventIndex: number,
  chosenId: string | undefined,
  kept: RowsKept,
  stretch?: Stretch,
): RowsKept {
  if (eventIndex < 0 || eventIndex >= analysis.events.length) return kept;
  const lanes = new Map(kept.lanes);
  const lines = new Map(kept.lines);
  for (const [layer, needed] of rowsAndLinesNeededAt(
    analysis,
    eventIndex,
    chosenId,
    stretch,
  )) {
    lanes.set(layer, Math.max(lanes.get(layer) ?? 1, needed.rows));
    lines.set(layer, Math.max(lines.get(layer) ?? 0, needed.lines));
  }
  return {
    lanes,
    lines,
    expected: Math.max(
      kept.expected,
      usualRowsNeededAt(analysis, eventIndex, stretch),
    ),
  };
}
