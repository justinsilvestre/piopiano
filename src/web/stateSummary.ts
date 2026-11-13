import { clip } from "#web/diagnostics-log.ts";

/** Fields whose own fields are described one by one, since they are too large to read as one value. */
const EXPANDED_FIELDS = new Set(["session"]);

/**
 * Describes the app's state as lines of `field = value`, each value written as JSON and cut to `maxLength` characters.
 * The session is described a field at a time.
 */
export function describeState(
  state: Readonly<Record<string, unknown>>,
  maxLength: number,
): string[] {
  return Object.entries(state).flatMap(([field, value]) =>
    EXPANDED_FIELDS.has(field) && isRecord(value)
      ? Object.entries(value).map(
          ([inner, innerValue]) =>
            `${field}.${inner} = ${clip(write(innerValue), maxLength)}`,
        )
      : [`${field} = ${clip(write(value), maxLength)}`],
  );
}

/** Writes a value as JSON, listing maps as objects and sets as arrays. */
function write(value: unknown): string {
  return (
    JSON.stringify(value, (_key, inner: unknown) => {
      if (inner instanceof Map) return Object.fromEntries(inner);
      if (inner instanceof Set) return [...inner];
      return inner;
    }) ?? String(value)
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
