/**
 * Writes a value as text that is the same for equal values, whatever order their maps, sets, and objects were built in.
 * Arrays keep their order. Maps are written as entries sorted by key, sets as sorted members, and objects with their keys sorted.
 * Fields holding `undefined` are kept, so that a field that is missing reads differently from one that is undefined.
 */
export function canonicalText(value: unknown): string {
  if (value === undefined) return "undefined";
  if (typeof value === "number") return numberText(value);
  if (typeof value !== "object" || value === null) return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalText).join(",")}]`;
  if (value instanceof Map) return `Map{${sortedEntriesText(value)}}`;
  if (value instanceof Set) return `Set[${sortedTexts([...value]).join(",")}]`;
  return `{${sortedEntriesText(new Map(Object.entries(value)))}}`;
}

function numberText(value: number): string {
  return Object.is(value, -0) ? "-0" : String(value);
}

function sortedEntriesText(map: ReadonlyMap<unknown, unknown>): string {
  return [...map]
    .map(([key, each]) => `${canonicalText(key)}:${canonicalText(each)}`)
    .sort()
    .join(",");
}

function sortedTexts(values: readonly unknown[]): readonly string[] {
  return values.map(canonicalText).sort();
}
