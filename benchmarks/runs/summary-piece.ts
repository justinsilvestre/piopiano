/**
 * A piece as `summary.json` holds it, as far as comparing two runs place by place needs it.
 * The fields marked optional are missing from summaries written before they were recorded.
 */

import type { CadenceResult } from "../cadences/cadence-standing.ts";
import type { RestsOnTable } from "../changes/rests-on.ts";
import type { Parting } from "../readings/agreed-partings.ts";
import type { MeasureTable } from "../references/measure-table.ts";

/** A stretch of an experts' reading the engine does not prefer in hindsight. */
export type SummaryPart = Readonly<{
  layer: "Key" | "Chord";
  onset: number;
  end: number;
  reading: string;
  heard: string;
  parting: Parting;
}>;

export type SummaryPlace = Readonly<{
  layer: "Key" | "Chord";
  onset: number;
  end: number;
  where: string;
  parts: readonly SummaryPart[];
}>;

type RecordedLater =
  | "onset"
  | "measureLength"
  | "beat"
  | "unmet"
  | "kindAtTheTime"
  | "kindInHindsight";

export type SummaryCadence = Omit<CadenceResult, RecordedLater> &
  Partial<Pick<CadenceResult, RecordedLater>>;

export type SummaryPiece = Readonly<{
  name: string;
  kind: string;
  experts: readonly Readonly<{ expert: string }>[];
  partingPlaces: readonly SummaryPlace[];
  cadences: Readonly<{ references: readonly SummaryCadence[] }>;
  restsOn?: RestsOnTable;
  measures?: MeasureTable;
}>;

/** One run of the benchmark: the name of its summary file and its pieces. */
export type Run = Readonly<{ name: string; pieces: readonly SummaryPiece[] }>;

/** The pieces of a parsed `summary.json`, or none where it holds no pieces, as for the held-out set. */
export const summaryPiecesOf = (summary: {
  pieces?: readonly SummaryPiece[];
}): readonly SummaryPiece[] => summary.pieces ?? [];

/** Whether the piece has two experts, so that its readings are the ones they share. */
export const isShared = (piece: SummaryPiece) => piece.experts.length > 1;

/** The kinds of piece in the order the summary gives them: Mozart, themes, Chopin, Bach, then any other. */
export function kindsInOrder(pieces: readonly SummaryPiece[]): string[] {
  const order = ["Mozart", "Variation", "Chopin", "Bach"];
  const rank = (kind: string) => {
    const at = order.findIndex((word) => kind.includes(word));
    return at < 0 ? order.length : at;
  };
  return [...new Set(pieces.map((each) => each.kind))].sort(
    (one, other) => rank(one) - rank(other) || one.localeCompare(other),
  );
}
