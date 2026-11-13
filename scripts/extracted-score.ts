/** Reads the steps and measures that the extraction threads write as JSON. */
import { z } from "zod";

/**
 * Reads a list of steps or measures as the extraction threads write it, where a value the app leaves undefined is
 * written as null so that its field is kept. Each null is read back as undefined.
 * The list is not checked: it comes from the app's own extraction, run by these scripts.
 */
export function extractedList<T>() {
  return z
    .array(z.unknown())
    .transform((items) => items.map(withUndefined) as T[]);
}

function withUndefined(value: unknown): unknown {
  if (value === null) return undefined;
  if (Array.isArray(value)) return value.map(withUndefined);
  if (typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, field]) => [key, withUndefined(field)]),
  );
}
