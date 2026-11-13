export type DiagnosticsEntry = { at: number; kind: string; detail: string };

export type DiagnosticsLog = ReturnType<typeof createDiagnosticsLog>;

/**
 * Keeps the most recent `capacity` events worth reporting when something goes wrong,
 * such as raw MIDI messages and the calls the app makes on storage, MIDI, sound, and the other devices it reaches.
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
  return clip(JSON.stringify(value) ?? String(value), maxLength);
}

/** Cuts text to at most `maxLength` characters, marking the cut. */
export function clip(text: string, maxLength: number): string {
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
}
