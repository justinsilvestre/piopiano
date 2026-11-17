/**
 * How many rows the page keeps under the score: as many as any note the cursor has stood on needs, so that the rows keep their height
 * as the cursor moves back and forth. Only the notes the cursor reaches are counted, since counting every note of a long passage takes long.
 */
import type { Analysis, Layer } from "#state/harmonicAnalysis/analysis.ts";
import { usualRowsNeededAt } from "#state/page/harmonicAnalysisExpected.ts";
import { rowsNeededAt } from "#state/page/harmonicAnalysisLanePlacement.ts";

/** The rows kept in each lane of readings, and in the row of what notes lead the ear to expect. */
export type RowsKept = Readonly<{
  lanes: ReadonlyMap<Layer, number>;
  expected: number;
}>;

export const noRowsKept: RowsKept = { lanes: new Map(), expected: 1 };

/** The rows kept once the cursor stands on the event, given those kept before, while the given reading is chosen, or none is. */
export function rowsKeptAt(
  analysis: Analysis,
  eventIndex: number,
  chosenId: string | undefined,
  kept: RowsKept,
): RowsKept {
  if (eventIndex < 0 || eventIndex >= analysis.events.length) return kept;
  const lanes = new Map(kept.lanes);
  for (const [layer, rows] of rowsNeededAt(analysis, eventIndex, chosenId))
    lanes.set(layer, Math.max(lanes.get(layer) ?? 1, rows));
  return {
    lanes,
    expected: Math.max(kept.expected, usualRowsNeededAt(analysis, eventIndex)),
  };
}
