/**
 * How far the background analysis of pieces has come, as far as exercises are concerned.
 */

import * as PieceIndex from "#state/sightReading/pieceIndex.ts";
import type { Sources } from "#state/sightReading.ts";

/**
 * Whether a piece has a current analysis, given which pieces have one shipped with the app and the analyses worked out on this device.
 */
export function isAnalysed(
  isShipped: (pieceId: string) => boolean,
  onDevice: ReadonlyMap<string, PieceIndex.PieceIndex>,
  pieceId: string,
): boolean {
  const pieceIndex = onDevice.get(pieceId);
  return (
    isShipped(pieceId) ||
    (pieceIndex === undefined ? false : PieceIndex.isCurrent(pieceIndex))
  );
}

/**
 * The number of pieces that exercises could be drawn from but have no current analysis yet.
 * Built-in pieces are not counted when only the user's own pieces are used.
 */
export function waitingCount(
  sources: Sources,
  isPieceAnalysed: (pieceId: string) => boolean,
  pieces: readonly Readonly<{ id: string; isBuiltIn: boolean }>[],
): number {
  return pieces
    .filter((piece) => sources === "OwnAndBuiltIn" || !piece.isBuiltIn)
    .filter((piece) => !isPieceAnalysed(piece.id)).length;
}
