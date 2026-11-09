/**
 * Keeps the steps and measures extracted from each score, so that a score is read again only when it,
 * or the code that reads it, changes.
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  type Extracted,
  extractionCodeHash,
  loadExtraction,
} from "./headless-app.ts";

/**
 * Opens the cache in `folder`, and returns a function that gives a score's extracted steps and measures as JSON text.
 * Scores missing from the cache are extracted one at a time, since the extraction shares one jsdom window.
 * The extraction code is loaded only once a score needs it.
 */
export function openExtractionCache(folder: string, scratch: string) {
  const codeHash = extractionCodeHash();
  let extraction: Promise<(file: string) => Promise<Extracted>> | undefined;
  let queue: Promise<unknown> = Promise.resolve();
  return (name: string, file: string): Promise<string> => {
    const scoreHash = createHash("sha256")
      .update(fs.readFileSync(file))
      .digest("hex");
    const stamp = `${scoreHash} ${codeHash}`;
    const textFile = path.join(folder, `${name}.json`);
    const stampFile = path.join(folder, `${name}.stamp`);
    if (isStamped(stampFile, stamp))
      return Promise.resolve(fs.readFileSync(textFile, "utf8"));
    const extracted = queue.then(async () => {
      extraction ??= loadExtraction(scratch);
      const text = JSON.stringify(await (await extraction)(file));
      fs.mkdirSync(folder, { recursive: true });
      fs.writeFileSync(textFile, text);
      fs.writeFileSync(stampFile, stamp);
      return text;
    });
    queue = extracted.catch(() => undefined);
    return extracted;
  };
}

/** Whether a cached file was written for the given stamp. */
export function isStamped(stampFile: string, stamp: string) {
  return (
    fs.existsSync(stampFile) && fs.readFileSync(stampFile, "utf8") === stamp
  );
}
