/**
 * The "Tension" row under the score: for each note up to the cursor, how far it lies from rest, in three bands,
 * as the way of hearing the passage that is followed hears it at the cursor. While that way is taken for a chosen reading,
 * the most likely way is kept behind it to compare.
 */
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import type { TensionColumnFinder } from "#state/harmonicAnalysis/engine/toTension.ts";
import {
  rootFollowed,
  tensionAt,
} from "#state/page/harmonicAnalysisHearing.ts";

export type TensionRow = Readonly<{
  /** Finds the column of an event up to the cursor. */
  columnAt: TensionColumnFinder;
  /** Finds the most likely way of hearing's column, while the row follows another. */
  behindAt: TensionColumnFinder | undefined;
}>;

export function tensionRow(
  analysis: Analysis,
  eventIndex: number,
  chosenId: string | undefined,
): TensionRow {
  const rootId = rootFollowed(analysis, eventIndex, chosenId);
  return {
    columnAt: tensionAt(analysis, eventIndex, rootId),
    behindAt:
      rootId === undefined ? undefined : tensionAt(analysis, eventIndex),
  };
}
