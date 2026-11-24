/** How much of an expert label's time the likeliest way of hearing agrees with it, event by event. */

import type { PlacedLabel } from "../references/place-labels.ts";
import type { Heard } from "./heard-at.ts";
import {
  isSameKey,
  isSameRoot,
  isSameTriad,
  readsChordAs,
} from "./same-reading.ts";

/**
 * The label's time, in whole notes, and how much of it the heard key, the heard chord's root, its root and triad quality
 * (a cadential six-four counting the same as a tonic six-four or as the dominant), and the same chord with the same member in the bass match the expert's.
 * The bass is compared only over `inversionOfTime`, the label's time where its figure settles the bass, which is all of it or none.
 */
export type TimeAgreement = Readonly<{
  time: number;
  keyTime: number;
  rootTime: number;
  chordTime: number;
  inversionTime: number;
  inversionOfTime: number;
}>;

const TOLERANCE = 1e-6;

/**
 * Each event sounding during the label counts from its onset, or the label's onset if it began earlier, until the next event or the label's end.
 * `heardByEvent` and `eventOnsets` are indexed by event.
 */
export function timeAgreementOf(
  label: PlacedLabel,
  heardByEvent: readonly Heard[],
  eventOnsets: readonly number[],
): TimeAgreement {
  const time = label.end - label.onset;
  const inversion = label.chord?.inversion;
  const agreeing = (isMet: (heard: Heard | undefined) => boolean) =>
    stretchesOf(label, eventOnsets)
      .filter(({ event }) => isMet(heardByEvent[event]))
      .reduce((sum, { length }) => sum + length, 0);
  return {
    time,
    keyTime: agreeing((heard) => isSameKey(heard?.key, label.key)),
    rootTime: agreeing((heard) => isSameRoot(heard?.chord, label.chord)),
    chordTime: agreeing((heard) =>
      readsChordAs(heard?.chord, heard?.inversion, label),
    ),
    inversionTime:
      inversion === undefined
        ? 0
        : agreeing(
            (heard) =>
              isSameTriad(heard?.chord, label.chord) &&
              heard?.inversion === inversion,
          ),
    inversionOfTime: inversion === undefined ? 0 : time,
  };
}

/**
 * The events sounding during the label, each with how long it lasts within the label: from its onset, or the label's onset if it began earlier,
 * until the next event or the label's end.
 */
export function stretchesOf(
  label: Pick<PlacedLabel, "onset" | "end">,
  eventOnsets: readonly number[],
): readonly Readonly<{ event: number; length: number }>[] {
  const sounding = eventOnsets.filter(
    (onset) => onset <= label.onset + TOLERANCE,
  ).length;
  const first = Math.max(0, sounding - 1);
  const stretches = [];
  for (let event = first; event < eventOnsets.length; event++) {
    const start = Math.max(label.onset, eventOnsets[event] ?? 0);
    if (start >= label.end - TOLERANCE) break;
    const end = Math.min(label.end, eventOnsets[event + 1] ?? label.end);
    stretches.push({ event, length: end - start });
  }
  return stretches;
}
