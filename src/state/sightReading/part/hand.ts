import { modBy } from "#core/basics.ts";
import { filterMap, findMap, group, maximum, minimum } from "#core/list.ts";
import type { Hand } from "#state/score/hand.ts";
import type { Note, Step } from "#state/score/step.ts";
import * as DetectPitch from "#state/sightReading/detectPitch.ts";
import type { Print } from "#state/sightReading/fingerprint.ts";
import * as Fingerprint from "#state/sightReading/fingerprint.ts";
import * as HandTexture from "#state/sightReading/handTexture.ts";
import * as Melody from "#state/sightReading/melody.ts";
import * as Busiest from "#state/sightReading/part/busiest.ts";
import * as Pitches from "#state/sightReading/part/pitches.ts";
import type { Strike } from "#state/sightReading/phraseEdges.ts";
import * as PhraseEdges from "#state/sightReading/phraseEdges.ts";

/**
 * What measuring one hand's part needs from the music of one measure. `SightReading.Part.HandFit` combines these into a hand's measurements.
 * The steps of each part are a written measure's, in time order.
 */

/**
 * `range` covers every note of the hand, tied ones too, and `outers` are the lowest and highest notes of each strike, for leaps.
 * `content` is a number for what the hand strikes and when, to find measures that repeat, and `figure` one for the figure it plays; each is nothing when the hand strikes nothing.
 * `aloneTimes` and `freeTimes` are the times of the strikes that count as alone, and as not holding a note, when nothing sounds into the measure from before.
 * `end` is when the hand's last note ends, or -1. `spans` are where each of its notes starts and ends, in order.
 * `lastRunStart` is where the last run of strikes starts when nothing sounds into the measure, and `strikeEnd` where the strikes' sound ends.
 * `nextFirst` is the hand's first strike if it falls on the downbeat, which a part before this measure may lead into.
 * `held` counts the notes the hand holds down together, and `lastBass` is the lowest note of the last step at which the hand sounds notes, tied ones too.
 */
export type HandPart = Readonly<{
  measureStart: number;
  range: readonly [number, number] | undefined;
  leaps: Leaps;
  struck: number;
  legerLines: number;
  isInUsualClef: boolean;
  pitches: Pitches.Pitches;
  content: number | undefined;
  busiest: Busiest.Busiest;
  shortestValue: number | undefined;
  strikes: number;
  alone: number;
  aloneTimes: readonly number[];
  holding: number;
  freeTimes: readonly number[];
  end: number;
  spans: readonly (readonly [number, number])[];
  soundsOnDownbeat: boolean;
  lastStruck: readonly number[] | undefined;
  line: Line;
  figure: number | undefined;
  firstStrikes: readonly Strike[];
  lastStrikes: readonly Strike[];
  lastRunStart: number | undefined;
  strikeEnd: number;
  fillsAlone: boolean;
  fillsAny: boolean;
  nextFirst: Strike | undefined;
  print: Print;
  held: Held;
  lastBass: number | undefined;
}>;

/** The largest move between consecutive strikes inside the measure, and the outer notes of its first and last strikes. */
export type Leaps = Readonly<{
  inside: number;
  first: readonly [number, number] | undefined;
  last: readonly [number, number] | undefined;
}>;

/** The notes along the hand's line, with repeated notes merged: the first and last, how many moves there are, and how many of them go by step. */
export type Line = Readonly<{
  first: number | undefined;
  last: number | undefined;
  moves: number;
  steps: number;
}>;

/**
 * The notes the hand holds down at each step, counting only notes struck in the measure, with the step's time;
 * the most of them at once; and the ends of the notes that may still sound in a later measure.
 */
export type Held = Readonly<{
  counts: readonly (readonly [number, number])[];
  most: number;
  overhang: readonly number[];
}>;

const tolerance = 1.0e-6;

export function ofSteps(hand: Hand, steps: readonly Step[]): HandPart {
  const own = steps.map((step) => ({
    ...step,
    notes: step.notes.filter((note) => note.hand === hand),
  }));
  const strikes = filterMap(
    (step: Step) => PhraseEdges.strikeAt(hand, step),
    steps,
  );
  const struckNotes = own.flatMap(struckIn);
  const alone = steps.reduce<AloneTally>(
    (tally, step) => tallyAlone(hand, step, tally),
    { alone: 0, strikes: 0, otherUntil: -1, times: undefined },
  );
  const holding = steps.reduce<HoldingTally>(
    (tally, step) => tallyHolding(hand, step, tally),
    { count: 0, heldUntil: -1, times: undefined },
  );
  const firstOwn = own[0];
  return {
    measureStart: steps[0]?.measureStart ?? 0,
    range: rangeOf(own.flatMap((step) => step.notes).map((note) => note.midi)),
    leaps: leapsOf(
      filterMap(
        (step: Step) => rangeOf(struckIn(step).map((note) => note.midi)),
        own,
      ),
    ),
    struck: struckNotes.length,
    legerLines: DetectPitch.mostLegerLines(own),
    isInUsualClef: steps.every((step) => isInUsualClef(hand, step)),
    pitches: Pitches.fromList(struckNotes.map((note) => note.midi)),
    content: hashOf(
      own.flatMap((step) =>
        struckIn(step).flatMap((note) => [
          ticks(step.timestamp - step.measureStart),
          note.midi,
          ticks(note.durationWholeNotes),
        ]),
      ),
    ),
    busiest: Busiest.ofTimes(
      own
        .filter((step) => struckIn(step).length > 0)
        .map((step) => step.timestamp),
    ),
    shortestValue: HandTexture.shortestOf(struckNotes),
    strikes: alone.strikes,
    alone: alone.alone,
    aloneTimes: timesToList(alone.times),
    holding: holding.count,
    freeTimes: timesToList(holding.times),
    end: holding.heldUntil,
    spans: own.flatMap((step) =>
      step.notes.map(
        (note) =>
          [step.timestamp, step.timestamp + note.durationWholeNotes] as const,
      ),
    ),
    soundsOnDownbeat:
      firstOwn === undefined
        ? false
        : Math.abs(firstOwn.timestamp - firstOwn.measureStart) < tolerance &&
          firstOwn.notes.length > 0,
    lastStruck: findMap(
      (step) => nonEmpty(struckIn(step).map((note) => note.midi)),
      [...own].reverse(),
    ),
    line: lineOf(
      filterMap((step: Step) => Melody.outerMidi(hand, step), steps),
    ),
    figure: hashOf(
      Melody.figureOf(hand, steps).flatMap(([a, b, c]) => [a, b, c]),
    ),
    firstStrikes: strikes.slice(0, 2),
    lastStrikes: [...strikes].reverse().slice(0, 2),
    lastRunStart: lastRunStartOf(strikes),
    strikeEnd: strikes.reduce(
      (latest, strike) => Math.max(strike.end, latest),
      -Infinity,
    ),
    fillsAlone:
      strikes.length === 1 && strikes[0] !== undefined
        ? PhraseEdges.fillsMeasure(strikes[0])
        : false,
    fillsAny: strikes.some(PhraseEdges.fillsMeasure),
    nextFirst: PhraseEdges.firstStrikeOn(hand, steps),
    print: Fingerprint.ofMeasure(own),
    held: heldOf(hand, steps),
    lastBass: findMap(
      (step) => minimum(step.notes.map((note) => note.midi)),
      [...own].reverse(),
    ),
  };
}

/** A number made from some numbers, which other numbers are unlikely to give, or nothing when there are none. */
function hashOf(values: readonly number[]): number | undefined {
  if (values.length === 0) return undefined;
  let hash = 17;
  for (const value of values) hash = modBy(2147483647, hash * 31 + value);
  return hash;
}

function ticks(wholeNotes: number): number {
  return Math.round(wholeNotes * 192);
}

function struckIn(step: Step): Note[] {
  return step.notes.filter((note) => !note.tiedFromPrevious);
}

function rangeOf(
  midis: readonly number[],
): readonly [number, number] | undefined {
  const low = minimum(midis);
  const high = maximum(midis);
  return low === undefined || high === undefined ? undefined : [low, high];
}

function nonEmpty<T>(items: readonly T[]): readonly T[] | undefined {
  return items.length === 0 ? undefined : items;
}

function leapsOf(outers: readonly (readonly [number, number])[]): Leaps {
  let inside = 0;
  for (let position = 1; position < outers.length; position++) {
    inside = Math.max(
      inside,
      leapBetween(
        outers[position - 1] as readonly [number, number],
        outers[position] as readonly [number, number],
      ),
    );
  }
  return { inside, first: outers[0], last: outers[outers.length - 1] };
}

/** The move from one strike to the next, measured on whichever of the top or bottom notes moves further. */
function leapBetween(
  [lowA, highA]: readonly [number, number],
  [lowB, highB]: readonly [number, number],
): number {
  return Math.max(Math.abs(lowB - lowA), Math.abs(highB - highA));
}

function isInUsualClef(hand: Hand, step: Step): boolean {
  return hand === "RightHand"
    ? step.clefs.upper === "Treble"
    : step.clefs.lower === "Bass";
}

function lineOf(notes: readonly number[]): Line {
  const merged = group(notes).map(([first]) => first);
  const moves: number[] = [];
  for (let position = 1; position < merged.length; position++) {
    moves.push((merged[position] as number) - (merged[position - 1] as number));
  }
  return {
    first: merged[0],
    last: merged[merged.length - 1],
    moves: moves.length,
    steps: moves.filter((move) => Math.abs(move) <= 2).length,
  };
}

/** The times of a tally, latest first, kept as a linked list so that adding one takes no copying. */
type Times = Readonly<{ time: number; earlier: Times }> | undefined;

function timesToList(times: Times): number[] {
  const list: number[] = [];
  for (let each = times; each !== undefined; each = each.earlier) {
    list.push(each.time);
  }
  return list.reverse();
}

type AloneTally = Readonly<{
  alone: number;
  strikes: number;
  otherUntil: number;
  times: Times;
}>;

/**
 * Counts the hand's strikes and those off the beat while the other hand sounds nothing, as `SightReading.HandTexture.offBeatAlone` does,
 * and keeps the times of the latter, which a note sounding into the measure from before could silence.
 */
function tallyAlone(hand: Hand, step: Step, tally: AloneTally): AloneTally {
  const otherNotes = step.notes.filter((note) => note.hand !== hand);
  const isAlone =
    strikesIn(hand, step) &&
    otherNotes.length === 0 &&
    tally.otherUntil <= step.timestamp + tolerance &&
    HandTexture.isOffBeat(step);
  return {
    alone: tally.alone + boolToInt(isAlone),
    strikes: tally.strikes + boolToInt(strikesIn(hand, step)),
    otherUntil: Math.max(tally.otherUntil, endOf(step, otherNotes)),
    times: isAlone
      ? { time: step.timestamp, earlier: tally.times }
      : tally.times,
  };
}

type HoldingTally = Readonly<{
  count: number;
  heldUntil: number;
  times: Times;
}>;

/**
 * Counts the strikes made while the hand holds a note, as `SightReading.HandTexture.movesWhileHolding` does,
 * and keeps the times of the other strikes, which a note held into the measure from before could make count.
 */
function tallyHolding(
  hand: Hand,
  step: Step,
  tally: HoldingTally,
): HoldingTally {
  const notes = step.notes.filter((note) => note.hand === hand);
  const isHolding =
    tally.heldUntil > step.timestamp + tolerance ||
    notes.some((note) => note.tiedFromPrevious);
  const strikes = strikesIn(hand, step);
  return {
    count: tally.count + boolToInt(strikes && isHolding),
    heldUntil: Math.max(tally.heldUntil, endOf(step, notes)),
    times:
      strikes && !isHolding
        ? { time: step.timestamp, earlier: tally.times }
        : tally.times,
  };
}

function endOf(step: Step, notes: readonly Note[]): number {
  return (
    maximum(notes.map((note) => step.timestamp + note.durationWholeNotes)) ?? -1
  );
}

function strikesIn(hand: Hand, step: Step): boolean {
  return step.notes.some(
    (note) => note.hand === hand && !note.tiedFromPrevious,
  );
}

function boolToInt(flag: boolean): number {
  return flag ? 1 : 0;
}

/** Where the last run of strikes that follow each other without a break starts, as `SightReading.PhraseEdges` finds runs. */
function lastRunStartOf(strikes: readonly Strike[]): number | undefined {
  let run: { start: number; end: number } | undefined;
  for (const strike of strikes) {
    run =
      run !== undefined && strike.start <= run.end + tolerance
        ? { start: run.start, end: Math.max(run.end, strike.end) }
        : { start: strike.start, end: strike.end };
  }
  return run?.start;
}

function heldOf(hand: Hand, steps: readonly Step[]): Held {
  const counts: (readonly [number, number])[] = [];
  let held: readonly (readonly [number, number])[] = [];
  for (const step of steps) {
    held = holdAt(hand, step, held);
    counts.push([step.timestamp, held.length]);
  }
  return {
    counts,
    most: counts.reduce((most, [, count]) => Math.max(most, count), 0),
    overhang: held.map(([, end]) => end),
  };
}

/** The notes the hand holds after a step: those it strikes there and those struck earlier that still sound, as `SightReading.Analysis` counts them. */
function holdAt(
  hand: Hand,
  step: Step,
  held: readonly (readonly [number, number])[],
): (readonly [number, number])[] {
  const struck = step.notes
    .filter((note) => note.hand === hand && !note.tiedFromPrevious)
    .map(
      (note) =>
        [step.timestamp, step.timestamp + note.durationWholeNotes] as const,
    );
  return [
    ...struck,
    ...held.filter(
      ([start, end]) =>
        start <= step.timestamp && end > step.timestamp + tolerance,
    ),
  ];
}
