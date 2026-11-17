/**
 * The "Tension" row under the score: for each note up to the cursor, how far it lies from rest, in three bands,
 * as the way of hearing the passage that is followed hears it at the cursor. While that way is taken for a chosen reading,
 * the most likely way is kept behind it to compare.
 */
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import type { TensionColumn } from "#state/harmonicAnalysis/hearing.ts";
import {
  rootFollowed,
  tensionAt,
} from "#state/page/harmonicAnalysisHearing.ts";

export type TensionRow = Readonly<{
  /** By event, from the first to the cursor. */
  columns: readonly TensionColumn[];
  /** The most likely way of hearing's columns, while the row follows another. */
  behind: readonly TensionColumn[] | undefined;
}>;

export function tensionRow(
  analysis: Analysis,
  eventIndex: number,
  chosenId: string | undefined,
): TensionRow {
  const rootId = rootFollowed(analysis, eventIndex, chosenId);
  return {
    columns: tensionAt(analysis, eventIndex, rootId),
    behind: rootId === undefined ? undefined : tensionAt(analysis, eventIndex),
  };
}
