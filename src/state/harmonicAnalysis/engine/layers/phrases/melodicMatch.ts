/**
 * Comparing stretches of melody, for telling repeated passages from new ones. The melody is the note struck in the top voice at each event,
 * so that an accompaniment heard while the melody rests is no part of it,
 * and two stretches match as far as their successive intervals and the time between their notes agree, wherever each begins in pitch.
 */
import {
  type Heard,
  topAt,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { firstEventFrom } from "#state/harmonicAnalysis/engine/observations/heardBetween.ts";
import type { Observations } from "#state/harmonicAnalysis/engine/observations/observations.ts";

/** A note of the melody: its pitch, and when it begins relative to the stretch it belongs to. */
export type MelodyNote = Readonly<{ midi: number; at: number }>;

/** How far two stretches must match to count as the same idea, exact or transposed: all but one of their comparisons. Both this share and the next are a choice, not from a source. */
export const SAME_IDEA = 5 / 6;

/** How little two stretches may match and still count as different ideas. */
export const DIFFERENT_IDEA = 1 / 2;

const melodiesByPassage = new WeakMap<
  Observations,
  Map<string, readonly MelodyNote[]>
>();

/**
 * The note struck in the top voice at each event from the given time, for the given length of time, in whole notes.
 * A stretch heard to its end is kept for the passage, since nothing heard later changes it.
 */
export function melodyFrom(
  heard: Heard,
  from: number,
  length: number,
): readonly MelodyNote[] {
  if (from + length > heard.time) return melodyHeard(heard, from, length);
  const kept = melodiesByPassage.get(heard.observations) ?? new Map();
  melodiesByPassage.set(heard.observations, kept);
  const key = `${from}:${length}`;
  const known = kept.get(key);
  if (known !== undefined) return known;
  const melody = melodyHeard(heard, from, length);
  kept.set(key, melody);
  return melody;
}

function melodyHeard(
  heard: Heard,
  from: number,
  length: number,
): readonly MelodyNote[] {
  const events = heard.events.slice(
    firstEventFrom(heard, from),
    firstEventFrom(heard, from + length),
  );
  return events.flatMap((event) => {
    const top = topAt(heard, event.index);
    return top !== undefined && top.eventIndex === event.index
      ? [{ midi: top.midi, at: event.onset - from }]
      : [];
  });
}

/**
 * The share of the two stretches' successive intervals and onsets that agree, from 0 to 1, comparing them note by note from the start.
 * A stretch with notes the other lacks matches less, and stretches of fewer than two notes cannot be compared.
 */
export function similarityOf(
  first: readonly MelodyNote[],
  second: readonly MelodyNote[],
): number {
  const longest = Math.max(first.length, second.length);
  if (Math.min(first.length, second.length) < 2) return 0;
  let agreeing = 0;
  for (let index = 1; index < Math.min(first.length, second.length); index++) {
    const [one, other] = [first[index], second[index]];
    const [oneBefore, otherBefore] = [first[index - 1], second[index - 1]];
    if (!one || !other || !oneBefore || !otherBefore) continue;
    if (one.midi - oneBefore.midi === other.midi - otherBefore.midi) agreeing++;
    if (one.at === other.at) agreeing++;
  }
  return agreeing / (2 * (longest - 1));
}

/** The melody of the measure that begins at the event: the stretch two phrases are compared by. */
export function openingAt(
  heard: Heard,
  eventIndex: number,
): readonly MelodyNote[] {
  const event = heard.events[eventIndex];
  return event === undefined
    ? []
    : melodyFrom(heard, event.onset, event.measureLength);
}

/** Whether the second stretch begins as the first does, on the same notes or nearly so, as the second phrase of a parallel period does. */
export function isSameBeginning(
  first: readonly MelodyNote[],
  second: readonly MelodyNote[],
): boolean {
  return (
    similarityOf(first, second) >= SAME_IDEA && !isTransposed(first, second)
  );
}

/** Whether the second stretch begins on another pitch than the first. */
export function isTransposed(
  first: readonly MelodyNote[],
  second: readonly MelodyNote[],
): boolean {
  return (first[0]?.midi ?? 0) !== (second[0]?.midi ?? 0);
}
