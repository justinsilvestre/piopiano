export type DiagnosticsEntry = { at: number; kind: string; detail: string };

export type DiagnosticsLog = ReturnType<typeof createDiagnosticsLog>;

/**
 * Keeps the most recent `capacity` events worth reporting when something goes wrong,
 * such as raw MIDI messages and the messages passed between Elm and the bridges.
 */
export function createDiagnosticsLog(
  capacity: number,
  now: () => number = Date.now,
) {
  const kept: DiagnosticsEntry[] = [];
  return {
    record(kind: string, detail: string) {
      kept.push({ at: now(), kind, detail });
      if (kept.length > capacity) kept.shift();
    },
    entries: (): DiagnosticsEntry[] => [...kept],
  };
}

/** Writes a value as JSON, cut to at most `maxLength` characters so that large payloads stay readable. */
export function summarize(value: unknown, maxLength: number): string {
  const json = JSON.stringify(value) ?? String(value);
  return json.length > maxLength ? `${json.slice(0, maxLength - 1)}…` : json;
}
