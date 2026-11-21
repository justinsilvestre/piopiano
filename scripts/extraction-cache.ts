/**
 * Keeps the steps and measures extracted from each score, so that a score is read again only when it,
 * or the code that reads it, changes.
 */

import type { PianoParts } from "#web/piano-staves.ts";
import { isExtraction } from "./extracted-score.ts";
import {
  type ExtractionBundle,
  startExtractionThreads,
} from "./extraction-bundle.ts";
import { readStamped, writeStamped } from "./stamped-files.ts";
import type { ThreadPool } from "./thread-pool.ts";

/** Kept extractions, and the threads that extract what is missing. */
export type ExtractionCache = {
  /** Gives a score's steps and measures as JSON text, given the name they are kept under, the file, and its hash. */
  extracted: (name: string, file: string, scoreHash: string) => Promise<string>;
  /** Stops the extraction threads, if any were started. */
  stop: () => Promise<void>;
};

/**
 * Opens the cache in `folder` for extractions with `bundle`. The extraction threads are started only once a score
 * needs extracting. The piano is found among each score's parts unless `parts` says that every part is the piano's.
 */
export function openExtractionCache(
  folder: string,
  bundle: ExtractionBundle,
  parts: PianoParts = "PianoOnly",
): ExtractionCache {
  let threads: ThreadPool<string> | undefined;
  const extracted = (name: string, file: string, scoreHash: string) =>
    keptOrExtracted(
      folder,
      name,
      extractionStamp(scoreHash, bundle.codeHash, parts),
      () => {
        threads ??= startExtractionThreads(bundle);
        return threads.ask({ file, parts });
      },
    );
  return { extracted, stop: async () => threads?.stop() };
}

/**
 * The extraction kept under the name, where it was made with the stamp and is in the shape the app reads today;
 * otherwise the score extracted again, which is then kept in its place.
 */
export async function keptOrExtracted(
  folder: string,
  name: string,
  stamp: string,
  extract: () => Promise<string>,
): Promise<string> {
  const kept = readStamped(folder, name, stamp);
  if (kept !== undefined && isExtraction(kept)) return kept;
  const text = await extract();
  writeStamped(folder, name, stamp, text);
  return text;
}

/** What a score's extraction is made from: the score, the code that reads it, and which of its parts are read as the piano's. */
export function extractionStamp(
  scoreHash: string,
  codeHash: string,
  parts: PianoParts,
): string {
  return `${scoreHash} ${codeHash} ${parts}`;
}
