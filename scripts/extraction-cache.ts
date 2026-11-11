/**
 * Keeps the steps and measures extracted from each score, so that a score is read again only when it,
 * or the code that reads it, changes.
 */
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
 * needs extracting.
 */
export function openExtractionCache(
  folder: string,
  bundle: ExtractionBundle,
): ExtractionCache {
  let threads: ThreadPool<string> | undefined;
  const extracted = async (name: string, file: string, scoreHash: string) => {
    const stamp = extractionStamp(scoreHash, bundle.codeHash);
    const kept = readStamped(folder, name, stamp);
    if (kept !== undefined) return kept;
    threads ??= startExtractionThreads(bundle);
    const text = await threads.ask({ file });
    writeStamped(folder, name, stamp, text);
    return text;
  };
  return { extracted, stop: async () => threads?.stop() };
}

/** What a score's extraction is made from: the score, and the code that reads it. */
export function extractionStamp(scoreHash: string, codeHash: string): string {
  return `${scoreHash} ${codeHash}`;
}
