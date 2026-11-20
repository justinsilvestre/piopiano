/**
 * How far back the engine weighs the music again. A hypothesis whose span ended before the start of the engine's hindsight is settled:
 * it keeps the likelihood it had, is no longer weighed again, and the builders of derived layers no longer work from it.
 * A hypothesis still open, such as the home key or a phrase under way, stays revisable however long ago it began.
 */
import {
  type CadenceHypothesis,
  type Hypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { Heard } from "#state/harmonicAnalysis/observations/heard.ts";
import type {
  Observations,
  ObservedEvent,
} from "#state/harmonicAnalysis/observations/observations.ts";

/**
 * How many seconds of music back from the latest event the engine's hindsight reaches.
 * Listeners follow the structure of music in detail over about 30 seconds, and larger spans have only weak effects on what they hear
 * (Tillmann and Bigand, Journal of Aesthetics and Art Criticism 62/2, 2004, p. 218).
 */
export const SECONDS_OF_HINDSIGHT = 30;

/**
 * How many seconds of music back from the latest event the key of the music is weighed again.
 * Listeners still sense a key they have left for up to about 20 seconds, and for less time once a cadence confirms the new key
 * (Farbood, "Memory of a Tonal Center after Modulation", Music Perception 34/1, 2016, pp. 71, 83–84, 89).
 */
export const SECONDS_OF_KEY_HINDSIGHT = 20;

/** The first event within the hindsight of the latest event heard: the earliest that began less than the hindsight's length before it. */
export function hindsightStart(heard: Heard): number {
  return firstEventWithin(heard, SECONDS_OF_HINDSIGHT);
}

/** The first event within the key's hindsight of the latest event heard. */
export function keyHindsightStart(heard: Heard): number {
  return firstEventWithin(heard, SECONDS_OF_KEY_HINDSIGHT);
}

/** The earliest event heard that began less than the given number of seconds before the latest event. */
function firstEventWithin(heard: Heard, seconds: number): number {
  const times = timesUpTo(heard);
  const reach = (times[heard.eventIndex] ?? 0) - seconds - TOLERANCE;
  let low = 0;
  let high = heard.eventIndex;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((times[middle] ?? 0) < reach) low = middle + 1;
    else high = middle;
  }
  return low;
}

/** A time this much short of the reach counts as reaching it, since the times are sums of fractions. */
const TOLERANCE = 1e-9;

/** Whether the hypothesis's span ended before the start of the hindsight, so that it is settled. */
export function isBeyondHindsight(
  hypothesis: Hypothesis,
  start: number,
): boolean {
  return hypothesis.end !== undefined && hypothesis.end <= start;
}

/**
 * Where the hypothesis's span ends, as far as settling goes. A hypothesis set aside stays as it was last weighed,
 * with no end if it was set aside while the music it reads was sounding, but some such hypotheses still end with that music:
 * - a Roman numeral, unlikely or closed, is a reading of its chord, so it ends where the chord does, as far as settling goes;
 * - a reading of chords or numerals heard together, such as a succession, a tonicization, a progression, a sequence, an embellishing chord
 *   or an embellishing tone, unlikely or closed, ends where the last of the chords or numerals it rests on does;
 * - a cadence, unlikely or closed, ends where its goal chord does;
 * - a progression still open ends where the last of its numerals does once that has ended, since no chord can extend it after music already settled;
 * - a chord, a phrase, a cadenced group, a melodic line or a pedal point, unlikely or closed, ends right after it begins, so that it settles once the music it began with lies behind the hindsight.
 */
export function settlingEndOf(
  hypothesis: Hypothesis,
  hypotheses: ReadonlyMap<string, Hypothesis>,
): number | undefined {
  if (hypothesis.end !== undefined) return hypothesis.end;
  if (hypothesis.kind === "Progression")
    return latestEndOf(hypothesis.restsOn, hypotheses);
  if (isLive(hypothesis)) return undefined;
  if (hypothesis.kind === "Numeral") {
    const chord = hypotheses.get(hypothesis.chordId);
    return chord && settlingEndOf(chord, hypotheses);
  }
  if (COVERING_KINDS.has(hypothesis.kind))
    return latestEndOf(hypothesis.restsOn, hypotheses);
  if (hypothesis.kind === "Cadence")
    return goalChordEndOf(hypothesis, hypotheses);
  if (READ_FROM_START_KINDS.has(hypothesis.kind)) return hypothesis.start + 1;
  return undefined;
}

/** The kinds of hypothesis that, set aside with no end, settle once they began before the start of the hindsight. */
const READ_FROM_START_KINDS: ReadonlySet<Hypothesis["kind"]> = new Set([
  "Chord",
  "Phrase",
  "CadencedGroup",
  "Line",
  "Pedal",
]);

/** The kinds of hypothesis that read only the chords or numerals they rest on, besides a key. */
const COVERING_KINDS: ReadonlySet<Hypothesis["kind"]> = new Set([
  "Succession",
  "Tonicization",
  "Progression",
  "Sequence",
  "EmbellishingChord",
  "Embellishment",
]);

/** Where the last of the chords or numerals with the given ids ends, as far as settling goes, once each has. Keys are left out. */
function latestEndOf(
  ids: readonly string[],
  hypotheses: ReadonlyMap<string, Hypothesis>,
): number | undefined {
  let latest: number | undefined;
  for (const id of ids) {
    const ground = hypotheses.get(id);
    if (ground?.kind === "Key") continue;
    const isCovered = ground?.kind === "Chord" || ground?.kind === "Numeral";
    const end = isCovered ? settlingEndOf(ground, hypotheses) : undefined;
    if (end === undefined) return undefined;
    latest = Math.max(latest ?? end, end);
  }
  return latest;
}

/** Where the cadence's goal chord ends, once it has: the chord its last numeral, the goal, reads. */
function goalChordEndOf(
  cadence: CadenceHypothesis,
  hypotheses: ReadonlyMap<string, Hypothesis>,
): number | undefined {
  if (cadence.goalEnd !== undefined) return cadence.goalEnd;
  const goal = hypotheses.get(cadence.restsOn.at(-1) ?? "");
  if (goal?.kind !== "Numeral") return undefined;
  return goal.end ?? hypotheses.get(goal.chordId)?.end;
}

/** Whether the hypothesis's span, as far as settling goes, ended before the start of the hindsight. */
export function isSettledSpan(
  hypothesis: Hypothesis,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  start: number,
): boolean {
  const end = settlingEndOf(hypothesis, hypotheses);
  return end !== undefined && end <= start;
}

/**
 * Whether the hypothesis with the given id, as the engine held it, is settled: it ended before the start of the hindsight,
 * and so did everything it rests on, apart from keys. How a key stands at a place before the start of the hindsight is final (see `keyLayer.ts`),
 * so a reading built on a key over music before it, such as a Roman numeral, settles there although the key is still open.
 * A phrase or cadenced group set aside with no end settles once it began before the start of the hindsight, whatever it rests on,
 * since the music it would be heard from again is music the listener has left behind.
 */
export function settledFinder(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  start: number,
): (id: string) => boolean {
  const known = new Map<string, boolean>();
  const isSettled = (id: string): boolean => {
    const found = known.get(id);
    if (found !== undefined) return found;
    const hypothesis = hypotheses.get(id);
    // A hypothesis counts as unsettled while what it rests on is worked out, so that hypotheses resting on each other end the search.
    known.set(id, false);
    const settled =
      hypothesis !== undefined &&
      isSettledSpan(hypothesis, hypotheses, start) &&
      (isSetAsidePhrase(hypothesis) ||
        hypothesis.restsOn.every((ground) => {
          const each = hypotheses.get(ground);
          return each === undefined || each.kind === "Key" || isSettled(ground);
        }));
    known.set(id, settled);
    return settled;
  };
  return isSettled;
}

function isSetAsidePhrase(hypothesis: Hypothesis): boolean {
  return (
    (hypothesis.kind === "Phrase" || hypothesis.kind === "CadencedGroup") &&
    hypothesis.end === undefined &&
    !isLive(hypothesis)
  );
}

/**
 * Whether the likelihood of the hypothesis with the given id is no longer worked out, since it ended before the start of the hindsight
 * and the paths of its layer are weighed only from that start. Keys are weighed over the whole passage, and a cadence is as likely
 * as the phrases it ends, so their likelihoods are always worked out.
 */
export function endedBeforeFinder(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  start: number,
): (id: string) => boolean {
  return (id) => {
    const hypothesis = hypotheses.get(id);
    return (
      hypothesis !== undefined &&
      hypothesis.kind !== "Key" &&
      hypothesis.kind !== "Cadence" &&
      isBeyondHindsight(hypothesis, start)
    );
  };
}

/** The likelihoods each live hypothesis settled by now had before the latest event, which it keeps. */
export function likelihoodsKept(
  before: ReadonlyMap<string, number>,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  isSettled: (id: string) => boolean,
): ReadonlyMap<string, number> {
  const kept = new Map<string, number>();
  for (const [id, likelihood] of before) {
    const hypothesis = hypotheses.get(id);
    if (hypothesis !== undefined && isLive(hypothesis) && isSettled(id))
      kept.set(id, likelihood);
  }
  return kept;
}

const timesByPassage = new WeakMap<Observations, number[]>();

/**
 * When each event heard so far begins, in seconds from the start at the score's tempo, the music played in the order heard.
 * Across a jump in the written score, as at a repeat, the time between two events runs to the end of the earlier one's measure and on from the start of the later one's.
 * The times are kept for the passage and extended as events are heard; each depends only on the events up to its own.
 */
function timesUpTo(heard: Heard): readonly number[] {
  const times = timesByPassage.get(heard.observations) ?? [];
  timesByPassage.set(heard.observations, times);
  for (let index = times.length; index <= heard.eventIndex; index++) {
    const event = heard.events[index];
    const before = heard.events[index - 1];
    if (event === undefined) break;
    times.push(
      before === undefined
        ? 0
        : (times[index - 1] ?? 0) + secondsBetween(before, event),
    );
  }
  return times;
}

/** How many seconds pass from one event to the next, at the earlier one's tempo in quarter notes a minute. */
function secondsBetween(before: ObservedEvent, event: ObservedEvent): number {
  const wholeNotes =
    event.measureStart === before.measureStart
      ? event.onset - before.onset
      : before.measureStart +
        before.measureLength -
        before.onset +
        (event.onset - event.measureStart);
  return (Math.max(0, wholeNotes) * 240) / (before.bpm > 0 ? before.bpm : 120);
}
