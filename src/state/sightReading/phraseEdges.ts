/**
 * Tells whether a hand's part of an excerpt starts and ends where a phrase does:
 * not after a long rest, not on the last note of the phrase before, not on the notes leading into the next phrase, and not in the middle of a run.
 * The steps are in time order, and a hand's notes count from where they are struck, with any notes tied to them.
 */
import { modBy } from "#core/basics.ts";
import {
  groupWhile,
  last as lastOf,
  maximum,
  minimum,
  uniqueBy,
} from "#core/list.ts";
import type { Hand } from "#state/score/hand.ts";
import * as Key from "#state/score/key.ts";
import type { TimeSignature } from "#state/score/measure.ts";
import type { Step } from "#state/score/step.ts";

/**
 * How long, as a share of a measure, the hand sounds nothing from the start of the first full measure; 0 when it starts in a pickup measure, and 1 when it plays nothing.
 */
export function leadingRest(
  hasPickup: boolean,
  hand: Hand,
  steps: readonly Step[],
): number {
  return leadingRestWith(
    firstFullMeasure(hasPickup, steps),
    firstStrikesOf(1, hand, steps)[0],
  );
}

/**
 * The leading rest, given the first full measure and the hand's first strike.
 */
export function leadingRestWith(
  firstFull: Span | undefined,
  firstStrike: Strike | undefined,
): number {
  if (firstFull === undefined || firstStrike === undefined) return 1;
  return Math.max(0, (firstStrike.start - firstFull.start) / firstFull.length);
}

/**
 * Whether the hand opens with a single note struck on the first downbeat and then falls silent, as when an excerpt begins with the end of the phrase before:
 * the silence lasts a beat or more, or the next note falls off the beat, or a short first note is followed by a longer one.
 */
export function startsOnTail(
  hasPickup: boolean,
  hand: Hand,
  steps: readonly Step[],
): boolean {
  return startsOnTailWith(
    hasPickup,
    firstFullMeasure(hasPickup, steps),
    firstStrikesOf(2, hand, steps),
  );
}

/**
 * Whether the hand opens on the tail of the phrase before, given the first full measure and the hand's first two strikes.
 */
export function startsOnTailWith(
  hasPickup: boolean,
  firstFull: Span | undefined,
  firstStrikes: readonly Strike[],
): boolean {
  const [first, next] = firstStrikes;
  if (firstFull === undefined || first === undefined || next === undefined)
    return false;
  const measure = firstFull;
  const beat = beatOf(first.timeSignature);
  return (
    !hasPickup &&
    Math.abs(first.start - measure.start) < tolerance &&
    next.start > first.end + tolerance &&
    first.end <= measure.start + measure.length + tolerance &&
    (next.start - first.end >= beat - tolerance ||
      isOffBeat(next) ||
      (first.length < beat - tolerance &&
        next.length > first.length + tolerance))
  );
}

/**
 * Whether the hand ends on notes that lead into the next phrase: a last note no longer than a beat, struck in the second half of the last measure and lasting up to its end,
 * that follows a silence in that half or a longer note.
 */
export function endsOnPickup(hand: Hand, steps: readonly Step[]): boolean {
  const strikes = strikesOf(hand, steps);
  const measure = lastMeasure(steps);
  const run = lastRun(strikes);
  const last = lastOf(strikes);
  if (measure === undefined || run === undefined || last === undefined)
    return false;
  return endsOnPickupWith(
    measure,
    isInSecondHalf(measure, run.start),
    last,
    strikes[strikes.length - 2],
  );
}

/**
 * Whether the hand ends on notes leading into the next phrase, given the last measure, whether the hand's last run of notes starts in its second half,
 * and the hand's last strike and the one before it.
 */
export function endsOnPickupWith(
  measure: Span,
  runsInSecondHalf: boolean,
  last: Strike,
  before: Strike | undefined,
): boolean {
  return (
    isLeadIn(measure, last) &&
    (runsInSecondHalf ||
      (before !== undefined ? before.length > last.length + tolerance : false))
  );
}

/**
 * Whether a time falls in the second half of a measure.
 */
export function isInSecondHalf(measure: Span, time: number): boolean {
  return time - measure.start >= measure.length / 2 - tolerance;
}

/**
 * Whether a strike falls in the second half of the measure, lasts up to its end, and is no longer than a beat.
 */
function isLeadIn(measure: Span, strike: Strike): boolean {
  return (
    isInSecondHalf(measure, strike.start) &&
    strike.end >= measure.start + measure.length - tolerance &&
    strike.length <= beatOf(strike.timeSignature) + tolerance
  );
}

/**
 * Whether the hand stops in the middle of a run: its last two notes are each shorter than a beat, follow each other without a break, and the last lasts up to the end of the excerpt.
 */
export function endsMidRun(hand: Hand, steps: readonly Step[]): boolean {
  const measure = lastMeasure(steps);
  const [last, before] = firstStrikesOf(2, hand, [...steps].reverse());
  if (measure === undefined || last === undefined || before === undefined)
    return false;
  return endsMidRunWith(measure, last, before);
}

/**
 * Whether the hand stops in the middle of a run, given the last measure, the hand's last strike, and the one before it.
 */
export function endsMidRunWith(
  measure: Span,
  last: Strike,
  before: Strike,
): boolean {
  return (
    last.length < beatOf(last.timeSignature) - tolerance &&
    before.length < beatOf(before.timeSignature) - tolerance &&
    before.end >= last.start - tolerance &&
    last.end >= measure.start + measure.length - tolerance
  );
}

/**
 * Whether the hand's first note, in steps as the score has them, is held over from before the first step, so that the excerpt opens on the tail of the phrase before.
 */
export function opensTiedIn(hand: Hand, steps: readonly Step[]): boolean {
  return (
    steps[0]?.notes.some(
      (note) => note.hand === hand && note.tiedFromPrevious,
    ) ?? false
  );
}

/**
 * Whether the hand's part leads on into the music that follows it in the score, so that the excerpt stops where a phrase does not:
 * its last note is struck off a downbeat and tied past the end;
 * it sounds up to the end, and a dynamic that sets a new loudness, or a crescendo, begins in its last measure, which marks the start of a phrase;
 * it holds one note through the whole measure before last, which ends a phrase, and then plays several notes, none held through the last measure;
 * or its last note, no longer than a beat, is struck after the last downbeat and lasts to the end,
 * and the line moves on from it by step, in the direction it came, to the hand's next note on the following downbeat,
 * unless that note is the tonic of the given key, on which a phrase can end.
 */
export function leadsOn(
  key: Key.Key | undefined,
  hand: Hand,
  steps: readonly Step[],
  following: readonly Step[],
): boolean {
  const strikes = strikesOf(hand, steps);
  const measure = lastMeasure(steps);
  const last = lastOf(strikes);
  if (measure === undefined || last === undefined) return false;
  return leadsOnWith(key, hand, {
    measure,
    last,
    before: strikes[strikes.length - 2],
    setsOff: setsOffAfterHeldNote(strikes),
    marksDynamic: marksDynamicIn(measure, steps),
    next: firstStrikeOn(hand, following),
  });
}

/**
 * How a hand's part ends: the last measure, the hand's last strike and the one before it,
 * whether it sets off after a held note, whether a dynamic is marked in the last measure, and the hand's first strike in the music after it, if on the downbeat.
 */
export type Ending = Readonly<{
  measure: Span;
  last: Strike;
  before: Strike | undefined;
  setsOff: boolean;
  marksDynamic: boolean;
  next: Strike | undefined;
}>;

/**
 * Whether the hand's part leads on into the music after it, given how it ends.
 */
export function leadsOnWith(
  key: Key.Key | undefined,
  hand: Hand,
  { measure, last, before, setsOff, marksDynamic, next }: Ending,
): boolean {
  return (
    (last.end > measure.start + measure.length + tolerance &&
      Math.abs(last.start - last.measureStart) > tolerance) ||
    (marksDynamic && last.end >= measure.start + measure.length - tolerance) ||
    setsOff ||
    (runsOn(measure, last) &&
      !isTonic(key, hand, last) &&
      runsByStep(hand, before, last, next))
  );
}

/**
 * Whether the measure before last holds a single strike through its whole length, and the last measure holds several, none of them through its whole length.
 */
function setsOffAfterHeldNote(strikes: readonly Strike[]): boolean {
  const measures = groupWhile(
    (a, b) => Math.abs(a.measureStart - b.measureStart) < tolerance,
    strikes,
  )
    .map(([first, rest]) => [first, ...rest])
    .reverse();
  const lastStrikes = measures[0];
  const held = measures[1]?.length === 1 ? measures[1][0] : undefined;
  if (lastStrikes === undefined || held === undefined) return false;
  return (
    fillsMeasure(held) &&
    lastStrikes.length > 1 &&
    !lastStrikes.some(fillsMeasure)
  );
}

/**
 * Whether a strike starts on the downbeat and lasts the whole measure.
 */
export function fillsMeasure(strike: Strike): boolean {
  return (
    Math.abs(strike.start - strike.measureStart) < tolerance &&
    strike.length >= measureLengthOf(strike.timeSignature) - tolerance
  );
}

function measureLengthOf(timeSignature: TimeSignature): number {
  return timeSignature.beats / timeSignature.beatType;
}

function marksDynamicIn(measure: Span, steps: readonly Step[]): boolean {
  return steps.some(
    (step) =>
      step.marksDynamic && step.measureStart >= measure.start - tolerance,
  );
}

/**
 * Whether a strike falls after the downbeat, lasts up to the end of the measure, and is no longer than a beat.
 */
function runsOn(measure: Span, strike: Strike): boolean {
  return (
    strike.start > measure.start + tolerance &&
    strike.end >= measure.start + measure.length - tolerance &&
    strike.length <= beatOf(strike.timeSignature) + tolerance
  );
}

/**
 * The hand's first strike in the steps, if it falls on their first downbeat.
 */
export function firstStrikeOn(
  hand: Hand,
  following: readonly Step[],
): Strike | undefined {
  const first = firstStrikesOf(1, hand, following)[0];
  return first !== undefined &&
    Math.abs(first.start - first.measureStart) < tolerance
    ? first
    : undefined;
}

/**
 * Whether the melody moves by step from the last strike to the next, in the same direction as it moved from the one before.
 */
function runsByStep(
  hand: Hand,
  before: Strike | undefined,
  last: Strike,
  next: Strike | undefined,
): boolean {
  const from = before === undefined ? undefined : melodyNoteOf(hand, before);
  const at = melodyNoteOf(hand, last);
  const to = next === undefined ? undefined : melodyNoteOf(hand, next);
  if (from === undefined || at === undefined || to === undefined) return false;
  const arriving = at - from;
  const leaving = to - at;
  return (
    Math.abs(leaving) >= 1 && Math.abs(leaving) <= 2 && arriving * leaving > 0
  );
}

/**
 * The note of a strike that carries the melody: the highest for the right hand and the lowest for the left.
 */
function melodyNoteOf(hand: Hand, strike: Strike): number | undefined {
  return hand === "RightHand" ? maximum(strike.midis) : minimum(strike.midis);
}

function isTonic(
  key: Key.Key | undefined,
  hand: Hand,
  strike: Strike,
): boolean {
  const midi = melodyNoteOf(hand, strike);
  return (
    key !== undefined &&
    midi !== undefined &&
    modBy(12, midi) === Key.pitchClassOf(key.tonic)
  );
}

/**
 * A note or chord the hand strikes, with where it starts and ends in whole notes, its length, and the measure it falls in.
 * A chord lasts as long as its longest note.
 */
export type Strike = Readonly<{
  start: number;
  end: number;
  length: number;
  measureStart: number;
  timeSignature: TimeSignature;
  midis: readonly number[];
}>;

function strikesOf(hand: Hand, steps: readonly Step[]): Strike[] {
  const strikes: Strike[] = [];
  for (const step of steps) {
    const strike = strikeAt(hand, step);
    if (strike !== undefined) strikes.push(strike);
  }
  return strikes;
}

/**
 * The hand's first strikes, up to the given number, found without going through the later steps.
 */
function firstStrikesOf(
  count: number,
  hand: Hand,
  steps: readonly Step[],
): Strike[] {
  const strikes: Strike[] = [];
  for (const step of steps) {
    if (strikes.length >= count) break;
    const strike = strikeAt(hand, step);
    if (strike !== undefined) strikes.push(strike);
  }
  return strikes;
}

export function strikeAt(hand: Hand, step: Step): Strike | undefined {
  const struck = step.notes.filter(
    (note) => note.hand === hand && !note.tiedFromPrevious,
  );
  const length = maximum(struck.map((note) => note.durationWholeNotes));
  if (length === undefined) return undefined;
  return {
    start: step.timestamp,
    end: step.timestamp + length,
    length,
    measureStart: step.measureStart,
    timeSignature: step.timeSignature,
    midis: struck.map((note) => note.midi),
  };
}

/**
 * Strikes that sound one after another without a break: where the first starts, where the sound ends, and the last strike.
 */
type Run = Readonly<{
  start: number;
  end: number;
  last: Strike;
}>;

function lastRun(strikes: readonly Strike[]): Run | undefined {
  let run: Run | undefined;
  for (const strike of strikes) {
    run =
      run !== undefined && strike.start <= run.end + tolerance
        ? { ...run, end: Math.max(run.end, strike.end), last: strike }
        : { start: strike.start, end: strike.end, last: strike };
  }
  return run;
}

export type Span = Readonly<{
  start: number;
  length: number;
}>;

/**
 * The first measure that is not a pickup: the second measure of the steps when they begin with a pickup, and otherwise the first.
 */
function firstFullMeasure(
  hasPickup: boolean,
  steps: readonly Step[],
): Span | undefined {
  const measures = uniqueBy((step) => step.measureStart, steps);
  const first = hasPickup ? measures[1] : measures[0];
  return first === undefined ? undefined : spanOf(first);
}

function lastMeasure(steps: readonly Step[]): Span | undefined {
  const last = lastOf(steps);
  return last === undefined ? undefined : spanOf(last);
}

export function spanOf(step: Step): Span {
  return {
    start: step.measureStart,
    length: step.timeSignature.beats / step.timeSignature.beatType,
  };
}

/**
 * The length of a beat in whole notes: a dotted quarter in compound meters such as 6/8, and otherwise the note value the time signature counts.
 */
function beatOf(timeSignature: TimeSignature): number {
  return timeSignature.beats > 3 &&
    modBy(3, timeSignature.beats) === 0 &&
    timeSignature.beatType >= 8
    ? 3 / timeSignature.beatType
    : 1 / timeSignature.beatType;
}

function isOffBeat(strike: Strike): boolean {
  const beats =
    (strike.start - strike.measureStart) / beatOf(strike.timeSignature);
  return Math.abs(beats - Math.round(beats)) > tolerance;
}

const tolerance = 1.0e-6;
