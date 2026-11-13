/**
 * Tells whether two values are structurally equal, as Elm's `==` does:
 * primitives by value, and arrays, plain objects, maps, and sets by their contents.
 */
export function equals(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (
    typeof a !== "object" ||
    typeof b !== "object" ||
    a === null ||
    b === null
  )
    return Number.isNaN(a) && Number.isNaN(b);
  if (Array.isArray(a)) return Array.isArray(b) && arraysEqual(a, b);
  if (a instanceof Map) return b instanceof Map && mapsEqual(a, b);
  if (a instanceof Set) return b instanceof Set && setsEqual(a, b);
  return objectsEqual(
    a as Record<string, unknown>,
    b as Record<string, unknown>,
  );
}

function arraysEqual(a: readonly unknown[], b: readonly unknown[]) {
  return (
    a.length === b.length && a.every((item, index) => equals(item, b[index]))
  );
}

function mapsEqual(
  a: ReadonlyMap<unknown, unknown>,
  b: ReadonlyMap<unknown, unknown>,
) {
  if (a.size !== b.size) return false;
  for (const [key, value] of a)
    if (!b.has(key) || !equals(value, b.get(key))) return false;
  return true;
}

function setsEqual(a: ReadonlySet<unknown>, b: ReadonlySet<unknown>) {
  if (a.size !== b.size) return false;
  for (const item of a) if (!b.has(item)) return false;
  return true;
}

/** Fields whose value is `undefined` count as absent, as a `Maybe` field holding `Nothing` would. */
function objectsEqual(a: Record<string, unknown>, b: Record<string, unknown>) {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const key of keys) if (!equals(a[key], b[key])) return false;
  return true;
}
