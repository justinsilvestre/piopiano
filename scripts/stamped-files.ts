/**
 * Keeps text in a folder next to a stamp that says what it was made from, so that it can be reused for as long as
 * that stays the same.
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

/** Reads the text kept under `name`, or nothing when it is missing or was made from something else than `stamp`. */
export function readStamped(
  folder: string,
  name: string,
  stamp: string,
): string | undefined {
  const stampFile = path.join(folder, `${name}.stamp`);
  if (!fs.existsSync(stampFile)) return undefined;
  if (fs.readFileSync(stampFile, "utf8") !== stamp) return undefined;
  return fs.readFileSync(path.join(folder, `${name}.json`), "utf8");
}

/** Keeps `text` under `name`, stamped with what it was made from. */
export function writeStamped(
  folder: string,
  name: string,
  stamp: string,
  text: string,
) {
  const stampFile = path.join(folder, `${name}.stamp`);
  fs.mkdirSync(folder, { recursive: true });
  // The stamp goes first and comes back last, so that text cut short by an interrupted run is never reused.
  fs.rmSync(stampFile, { force: true });
  fs.writeFileSync(path.join(folder, `${name}.json`), text);
  fs.writeFileSync(stampFile, stamp);
}

/** The SHA-256 hash of a file's bytes, as hex. */
export function hashFile(file: string): string {
  return hashText(fs.readFileSync(file));
}

/** The SHA-256 hash of some text or bytes, as hex. */
export function hashText(text: string | Uint8Array): string {
  return createHash("sha256").update(text).digest("hex");
}
