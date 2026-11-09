/**
 * Keeps the analysis of each built-in piece, its candidate excerpts, so that a piece is read and segmented again only
 * when its score, the code that reads scores, or the analyser's version changes. What is worked out from the candidates,
 * such as the exercise index and the grade, is then quick to redo.
 */
import fs from "node:fs";
import path from "node:path";
import { isStamped } from "./extraction-cache.ts";
import {
  type Ask,
  type Extracted,
  extractionCodeHash,
  loadExtraction,
} from "./headless-app.ts";

/**
 * Opens the cache in `folder`, and returns a function that gives a piece's analysis as JSON text, given the piece's id,
 * its score file, and the score's hash. A piece missing from the cache is extracted and then analysed with `analyse`.
 * Scores are extracted one at a time, since the extraction shares one jsdom window, and the extraction code is loaded
 * only once a score needs it.
 */
export function openCandidateCache(
  folder: string,
  scratch: string,
  analyserVersion: number,
  analyse: Ask<unknown>,
) {
  const codeHash = extractionCodeHash();
  let extraction: Promise<(file: string) => Promise<Extracted>> | undefined;
  let queue: Promise<unknown> = Promise.resolve();
  const extract = (file: string): Promise<Extracted> => {
    const extracted = queue.then(async () => {
      extraction ??= loadExtraction(scratch);
      return (await extraction)(file);
    });
    queue = extracted.catch(() => undefined);
    return extracted;
  };
  return async (
    pieceId: string,
    file: string,
    scoreHash: string,
  ): Promise<string> => {
    const stamp = `${scoreHash} ${codeHash} ${analyserVersion}`;
    const textFile = path.join(folder, `${pieceId}.json`);
    const stampFile = path.join(folder, `${pieceId}.stamp`);
    if (isStamped(stampFile, stamp)) return fs.readFileSync(textFile, "utf8");
    const extracted = await extract(file);
    const text = JSON.stringify(
      await analyse({ tag: "analyse", pieceId, ...extracted }),
    );
    fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(textFile, text);
    fs.writeFileSync(stampFile, stamp);
    return text;
  };
}
