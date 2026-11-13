/**
 * Runs the app's own TypeScript modules on worker threads in Node, outside a browser.
 * Scripts use these to work out what the app would, with the app's own code.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { startThreadPool, type ThreadPool } from "./thread-pool.ts";

/**
 * Makes a scratch folder, and removes it once `work` is done.
 */
export async function withScratch<T>(
  work: (scratch: string) => Promise<T>,
): Promise<T> {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "piopiano-headless-"));
  try {
    return await work(scratch);
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}

/**
 * Starts the thread script `threadFile`, a file in this folder, on `threadCount` threads, so that requests are worked on in parallel.
 * By default it uses half the processor's cores, up to eight; more threads made analysis slower, not faster.
 * The script must answer each request with `{ answer }` or `{ error }`.
 */
export function startAppThreads<Answer>(
  threadFile: string,
  threadCount = Math.max(
    1,
    Math.min(8, Math.floor(os.availableParallelism() / 2)),
  ),
): ThreadPool<Answer> {
  const script = pathToFileURL(path.join(import.meta.dirname, threadFile));
  return startThreadPool(script, {}, threadCount);
}
