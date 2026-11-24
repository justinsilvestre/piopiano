/**
 * The "Tension" row under the score: for each note up to the cursor, how far it lies from rest, in three bands,
 * as the way of hearing the passage that is followed hears it at the cursor. While that way is taken for a chosen reading,
 * the most likely way is kept behind it to compare. The row is scaled to the stretch of the passage shown, so that its tallest column fits.
 */
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import type { TensionColumnFinder } from "#state/harmonicAnalysis/engine/output/toTension.ts";
import type { TensionColumn } from "#state/harmonicAnalysis/hearing.ts";
import {
  rootFollowed,
  tensionAt,
} from "#state/page/harmonicAnalysis/hearing.ts";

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

/** The height of the row and the pixels a unit of tension takes where every column fits. */
type Scale = Readonly<{ rowHeight: number; usualUnit: number }>;

/**
 * The pixels a unit of tension takes in the row over the events from `from` up to but not including `to`:
 * the usual amount, or less where the tallest column there, or the column of the most likely way kept behind it, would not fit the row.
 */
export function tensionUnitOver(
  row: TensionRow,
  { from, to }: Readonly<{ from: number; to: number }>,
  { rowHeight, usualUnit }: Scale,
): number {
  let tallest = 0;
  for (let event = from; event < to; event++)
    for (const column of [row.columnAt(event), row.behindAt?.(event)])
      if (column !== undefined) tallest = Math.max(tallest, totalOf(column));
  return tallest * usualUnit > rowHeight ? rowHeight / tallest : usualUnit;
}

/** How far a column lies from rest in all, the sum of its three bands. */
export function totalOf(column: TensionColumn): number {
  return (
    (column.key?.sum ?? 0) + (column.chord?.sum ?? 0) + (column.notes?.sum ?? 0)
  );
}
