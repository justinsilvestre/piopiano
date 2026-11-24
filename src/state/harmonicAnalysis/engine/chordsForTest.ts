/** Passages of block chords written out for engine tests, and lookups of what the engine holds after them. */

import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { TestEvent } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

/** Chords in half notes, each written from the bass up, the bass in the left hand. */
export function chords(
  ...voicings: readonly (readonly string[])[]
): readonly TestEvent[] {
  return voicings.map(([bass = "C3", ...upper], index) => ({
    at: index / 2,
    notes: [
      { name: bass, length: 0.5, hand: "LeftHand" as const },
      ...upper.map((name) => ({ name, length: 0.5 })),
    ],
  }));
}

/**
 * The chords in half notes, the first repeated so that the last begins the fourth measure,
 * where a phrase of typical length reaches its goal.
 */
export function chordsToMeasureFour(
  ...voicings: readonly (readonly string[])[]
): readonly TestEvent[] {
  const [first = []] = voicings;
  const repeats = Math.max(0, 7 - voicings.length);
  return chords(...Array.from({ length: repeats }, () => first), ...voicings);
}

/** The labels of the hypotheses of the given kind the engine has not ruled out once the whole passage is heard and the music has stopped. */
export function labelsOf(
  events: readonly TestEvent[],
  kind: Hypothesis["kind"],
): readonly string[] {
  return liveLabelsIn(snapshotsOf(events).at(-1), kind);
}

/** The labels of the hypotheses of the given kind the engine has not ruled out as the last event is heard, before it is known that the music stops there. */
export function labelsAtLastEventOf(
  events: readonly TestEvent[],
  kind: Hypothesis["kind"],
): readonly string[] {
  return liveLabelsIn(snapshotsOf(events)[events.length - 1], kind);
}

function liveLabelsIn(
  snapshot: Snapshot | undefined,
  kind: Hypothesis["kind"],
): readonly string[] {
  return [...(snapshot?.hypotheses.values() ?? [])].flatMap((hypothesis) =>
    hypothesis.kind === kind && isLive(hypothesis) ? [hypothesis.label] : [],
  );
}
