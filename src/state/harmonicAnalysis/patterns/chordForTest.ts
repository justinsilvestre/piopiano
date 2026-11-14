/** Chords and keys written in short for tests. */
import type { Chord, Quality } from "#state/harmonicAnalysis/patterns/chord.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";

/** A spelled pitch from a name such as "C", "F#", or "Bb". */
export function spelled(name: string) {
  const alter = name.endsWith("#")
    ? 1
    : name.endsWith("b") && name.length > 1
      ? -1
      : 0;
  return { letter: name.charAt(0), alter };
}

export const chord = (root: string, quality: Quality = "Major"): Chord => ({
  root: spelled(root),
  quality,
});

export const key = (tonic: string, mode: Key["mode"] = "Major"): Key => ({
  tonic: spelled(tonic),
  mode,
});
