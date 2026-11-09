/** A built-in piece's analysis as shipped with the app, with a hash of the score file it was made from. */
export type ShippedAnalysis = {
  pieceId: string;
  analyserVersion: number;
  scoreHash: string;
  candidates: unknown[];
};

/** What the analysis of one built-in piece must match to count as up to date. */
export type Expected = { pieceId: string; scoreHash: string };

/**
 * Lists the ids of the built-in pieces whose shipped analysis is missing, was made from another version of
 * the score, or was made by another version of the analyser.
 */
export function outdatedPieceIds(
  expected: Expected[],
  shipped: ShippedAnalysis[],
  analyserVersion: number,
): string[] {
  return expected
    .filter((piece) => !isUpToDate(piece, shipped, analyserVersion))
    .map((piece) => piece.pieceId);
}

/** Lists the ids of shipped analyses for pieces no longer in the library. */
export function leftoverPieceIds(
  expected: Expected[],
  shipped: ShippedAnalysis[],
): string[] {
  const ids = new Set(expected.map((piece) => piece.pieceId));
  return shipped
    .map((analysis) => analysis.pieceId)
    .filter((id) => !ids.has(id));
}

function isUpToDate(
  piece: Expected,
  shipped: ShippedAnalysis[],
  analyserVersion: number,
): boolean {
  const analysis = shipped.find((each) => each.pieceId === piece.pieceId);
  return (
    analysis?.scoreHash === piece.scoreHash &&
    analysis.analyserVersion === analyserVersion
  );
}

/** Writes the analyses as a JSON array with one piece per line, so that a change to one piece shows as one changed line. */
export function formatShippedAnalyses(analyses: ShippedAnalysis[]): string {
  const lines = analyses.map((analysis) => JSON.stringify(analysis));
  return `[\n${lines.join(",\n")}\n]\n`;
}
