/** Contexts for tests: a passage written out, heard up to an event, under an interpretation given in short. */
import {
  type Context,
  contextOf,
} from "#state/harmonicAnalysis/engine/context.ts";
import type {
  CadenceChoice,
  Segment,
} from "#state/harmonicAnalysis/engine/interpretation.ts";
import { heardUpTo } from "#state/harmonicAnalysis/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";
import {
  stepsOf,
  type TestEvent,
} from "#state/harmonicAnalysis/observations/passageForTest.ts";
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

export const span = (
  start: number,
  heardAs: Chord,
  inKey: Key = key("C"),
): Segment => ({ start, chord: heardAs, key: inKey });

export function contextFor(
  events: readonly TestEvent[],
  segments: readonly Segment[],
  eventIndex = events.length - 1,
  cadences: readonly CadenceChoice[] = [],
): Context {
  return contextOf(heardUpTo(observe(stepsOf(events)), eventIndex), {
    segments,
    cadences,
  });
}
