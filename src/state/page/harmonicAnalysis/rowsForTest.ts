/** The rows tests keep under the score: as many as any note of the analysis needs, as if the cursor had stood on every note. */
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import {
  noRowsKept,
  type RowsKept,
  rowsKeptAt,
} from "#state/page/harmonicAnalysis/rowsKept.ts";

export function allRowsOf(
  analysis: Analysis,
  chosenId: string | undefined,
): RowsKept {
  return analysis.events.reduce(
    (kept, _, eventIndex) => rowsKeptAt(analysis, eventIndex, chosenId, kept),
    noRowsKept,
  );
}
