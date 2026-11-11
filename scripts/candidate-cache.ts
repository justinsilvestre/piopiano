/**
 * Keeps the analysis of each built-in piece, its candidate excerpts, so that a piece is segmented again only when
 * what was extracted from its score or the analyser's version changes. What is worked out from the candidates,
 * such as the exercise index and the grade, is then quick to redo.
 */
import { hashText, readStamped, writeStamped } from "./stamped-files.ts";
import type { Ask } from "./thread-pool.ts";

/**
 * Opens the cache in `folder`, and returns a function that gives a piece's analysis as JSON text, given the piece's id
 * and its extracted steps and measures as JSON text. A piece missing from the cache is analysed with `analyse`.
 * With `isFresh`, the piece is analysed again and the cache is neither read nor written, so that trying out an
 * analyser change without a new version leaves the kept analyses as they were.
 */
export function openCandidateCache(
  folder: string,
  analyserVersion: number,
  analyse: Ask<unknown>,
) {
  return async (
    pieceId: string,
    extracted: string,
    isFresh: boolean,
  ): Promise<string> => {
    const stamp = candidateStamp(extracted, analyserVersion);
    const kept = isFresh ? undefined : readStamped(folder, pieceId, stamp);
    if (kept !== undefined) return kept;
    const request = `{"tag":"analyse","pieceId":${JSON.stringify(pieceId)},${extracted.slice(1)}`;
    const text = JSON.stringify(await analyse(request));
    if (!isFresh) writeStamped(folder, pieceId, stamp, text);
    return text;
  };
}

/** What a piece's analysis is made from: the steps and measures extracted from its score, and the analyser's version. */
export function candidateStamp(
  extracted: string,
  analyserVersion: number,
): string {
  return `${hashText(extracted)} ${analyserVersion}`;
}
