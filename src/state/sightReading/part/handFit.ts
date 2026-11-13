import type { Step } from "#state/score/step.ts";
import type { Print } from "#state/sightReading/fingerprint.ts";
import * as Fingerprint from "#state/sightReading/fingerprint.ts";
import type { HandFit } from "#state/sightReading/level.ts";
import * as Busiest from "#state/sightReading/part/busiest.ts";
import type { HandPart } from "#state/sightReading/part/hand.ts";
import * as Pitches from "#state/sightReading/part/pitches.ts";
import type { Span, Strike } from "#state/sightReading/phraseEdges.ts";
import * as PhraseEdges from "#state/sightReading/phraseEdges.ts";
import type { Tonality } from "#state/sightReading/phrasing.ts";
import * as Phrasing from "#state/sightReading/phrasing.ts";

/** A hand's measurements, as `SightReading.Level.HandFit` describes them, gathered measure by measure from the hand's parts. */

/**
 * What a hand's measurements take from the excerpt as a whole: the hand's range, the excerpt's notes per measure and how many notes both hands strike,
 * whether it starts with a pickup, whether the hand is tied in or leads on past it, the key, its first and last steps, and its first full measure.
 */
export type Context = Readonly<{
  range: readonly [number, number];
  notesPerMeasure: number;
  allStruck: number;
  hasPickup: boolean;
  isTiedIn: boolean;
  leadsOn: boolean;
  tonality: Tonality;
  first: Step;
  last: Step;
  firstFull: Span | undefined;
}>;

/** A hand's part of a run of measures, as far as the measurements need it. */
export type Run = Readonly<{
  leap: number;
  lastOuter: readonly [number, number] | undefined;
  struck: number;
  legerLines: number;
  isInUsualClef: boolean;
  pitches: Pitches.Pitches;
  contents: ReadonlySet<number>;
  contentCount: number;
  busiest: Busiest.Run;
  shortest: number | undefined;
  strikes: number;
  alone: number;
  otherEnd: number;
  holding: number;
  ownEnd: number;
  sounding: readonly [number, number];
  isFirstSilent: boolean;
  laterSilent: number;
  measures: number;
  lastStruck: readonly number[] | undefined;
  line: Line;
  figures: ReadonlyMap<number, number>;
  commonestFigure: number;
  firstStrikes: readonly Strike[];
  lastStrikes: readonly Strike[];
  strikeEndBefore: number;
  latestStrikeEnd: number;
  latestRunStart: number | undefined;
  prints: readonly Print[];
  held: Held;
  lastBass: number | undefined;
  striking: readonly (readonly [number, HandPart])[];
}>;

export type Line = Readonly<{
  last: number | undefined;
  moves: number;
  steps: number;
}>;

/** The most notes held at once so far, and the ends of the notes that may still sound. */
export type Held = Readonly<{
  most: number;
  carried: readonly number[];
}>;

const tolerance = 1.0e-6;

export const start = {
  leap: 0,
  lastOuter: undefined,
  struck: 0,
  legerLines: 0,
  isInUsualClef: true,
  pitches: Pitches.empty,
  contents: new Set<number>(),
  contentCount: 0,
  busiest: Busiest.start,
  shortest: undefined,
  strikes: 0,
  alone: 0,
  otherEnd: -1,
  holding: 0,
  ownEnd: -1,
  sounding: [0, -1],
  isFirstSilent: false,
  laterSilent: 0,
  measures: 0,
  lastStruck: undefined,
  line: { last: undefined, moves: 0, steps: 0 },
  figures: new Map<number, number>(),
  commonestFigure: 0,
  firstStrikes: [],
  lastStrikes: [],
  strikeEndBefore: -Infinity,
  latestStrikeEnd: -Infinity,
  latestRunStart: undefined,
  prints: [],
  held: { most: 0, carried: [] },
  lastBass: undefined,
  striking: [],
} satisfies Run;

/**
 * Adds the hand's part of the next measure to a run, given the other hand's part of the same measure.
 * Notes still sounding from earlier measures, in either hand, change what counts in the new measure.
 */
export function add(part: HandPart, other: HandPart, run: Run): Run {
  const isSilent = !(
    run.ownEnd > part.measureStart + tolerance || part.soundsOnDownbeat
  );
  const contents =
    part.content === undefined
      ? run.contents
      : new Set(run.contents).add(part.content);
  const contentCount =
    part.content === undefined ? run.contentCount : run.contentCount + 1;
  const [figures, commonest] = addFigure(
    part.figure,
    run.figures,
    run.commonestFigure,
  );
  return {
    leap: Math.max(
      run.leap,
      Math.max(part.leaps.inside, leapAcross(run.lastOuter, part.leaps.first)),
    ),
    lastOuter: orElse(run.lastOuter, part.leaps.last),
    struck: run.struck + part.struck,
    legerLines: Math.max(run.legerLines, part.legerLines),
    isInUsualClef: run.isInUsualClef && part.isInUsualClef,
    pitches: Pitches.union(part.pitches, run.pitches),
    contents,
    contentCount,
    busiest: Busiest.add(part.busiest, run.busiest),
    shortest: minimumOf(run.shortest, part.shortestValue),
    strikes: run.strikes + part.strikes,
    alone:
      run.alone +
      part.alone -
      part.aloneTimes.filter((time) => run.otherEnd > time + tolerance).length,
    otherEnd: Math.max(run.otherEnd, other.end),
    holding:
      run.holding +
      part.holding +
      part.freeTimes.filter((time) => run.ownEnd > time + tolerance).length,
    ownEnd: Math.max(run.ownEnd, part.end),
    sounding: part.spans.reduce<readonly [number, number]>(
      (sounding, span) => Phrasing.addSounding(span, sounding),
      run.sounding,
    ),
    isFirstSilent: (run.measures === 0 && isSilent) || run.isFirstSilent,
    laterSilent: run.laterSilent + boolToInt(run.measures > 0 && isSilent),
    measures: run.measures + 1,
    lastStruck: orElse(run.lastStruck, part.lastStruck),
    line: addLine(part, run.line),
    figures,
    commonestFigure: commonest,
    firstStrikes: [...run.firstStrikes, ...part.firstStrikes].slice(0, 2),
    lastStrikes: [...part.lastStrikes, ...run.lastStrikes].slice(0, 2),
    strikeEndBefore: Math.max(run.strikeEndBefore, run.latestStrikeEnd),
    latestStrikeEnd: part.strikeEnd,
    latestRunStart: part.lastRunStart,
    prints: [part.print, ...run.prints],
    held: addHeld(part, run.held),
    lastBass: orElse(run.lastBass, part.lastBass),
    striking:
      part.strikes > 0
        ? [[run.measures, part] as const, ...run.striking].slice(0, 2)
        : run.striking,
  };
}

function leapAcross(
  lastOuter: readonly [number, number] | undefined,
  first: readonly [number, number] | undefined,
): number {
  return lastOuter === undefined || first === undefined
    ? 0
    : leapBetween(lastOuter, first);
}

function addFigure(
  figure: number | undefined,
  figures: ReadonlyMap<number, number>,
  commonest: number,
): readonly [ReadonlyMap<number, number>, number] {
  if (figure === undefined) return [figures, commonest];
  const count = (figures.get(figure) ?? 0) + 1;
  return [new Map(figures).set(figure, count), Math.max(commonest, count)];
}

function addLine(part: HandPart, line: Line): Line {
  const across =
    part.line.first === undefined || line.last === undefined
      ? 0
      : part.line.first - line.last;
  return {
    last: orElse(line.last, part.line.last),
    moves: line.moves + part.line.moves + boolToInt(across !== 0),
    steps:
      line.steps +
      part.line.steps +
      boolToInt(across !== 0 && Math.abs(across) <= 2),
  };
}

/** Counts the notes held at each step of the part, together with those still sounding from earlier measures. */
function addHeld(part: HandPart, held: Held): Held {
  const counts = part.held.counts.map(
    ([time, count]) =>
      count + held.carried.filter((end) => end > time + tolerance).length,
  );
  const lastTime = part.held.counts.reduce(
    (latest, [time]) => Math.max(latest, time),
    -Infinity,
  );
  return {
    most: counts.reduce((most, count) => Math.max(most, count), held.most),
    carried: [
      ...held.carried.filter((end) => end > lastTime + tolerance),
      ...part.held.overhang,
    ],
  };
}

export function measure(context: Context, run: Run): HandFit {
  const [low, high] = context.range;
  const lastSpan = PhraseEdges.spanOf(context.last);
  return {
    span: high - low,
    longestLeap: run.leap,
    notesPerMeasure:
      (context.notesPerMeasure * run.struck) / Math.max(1, context.allStruck),
    legerLines: run.legerLines,
    isInUsualClef: run.isInUsualClef,
    distinctPitches: Pitches.size(run.pitches),
    repeatedMeasures: run.contentCount - run.contents.size,
    busiestHalfNote: Busiest.most(run.busiest),
    shortestValue: run.shortest ?? 1,
    offBeatAlone: shareOf(run.alone, run.strikes),
    movesWhileHolding: run.holding,
    restShare: Phrasing.restShareWith(
      context.first,
      context.last,
      run.sounding[0],
    ),
    silentDownbeats:
      run.laterSilent + boolToInt(run.isFirstSilent && !context.hasPickup),
    endsOnChromatic: Phrasing.endsOnChromaticAt(
      context.tonality,
      run.lastStruck ?? [],
    ),
    endsOnLeadingNote: Phrasing.endsOnLeadingNoteAt(
      context.tonality,
      run.lastStruck ?? [],
    ),
    stepwiseShare: shareOf(run.line.steps, run.line.moves),
    commonestFigure: run.commonestFigure,
    leadingRest: PhraseEdges.leadingRestWith(
      context.firstFull,
      run.firstStrikes[0],
    ),
    startsOnTail:
      PhraseEdges.startsOnTailWith(
        context.hasPickup,
        context.firstFull,
        run.firstStrikes,
      ) || context.isTiedIn,
    endsOnPickup: endsOnPickup(lastSpan, run) || context.leadsOn,
    endsMidRun: endsMidRun(lastSpan, run.lastStrikes),
    measurePrints: measurePrints(run.prints),
  };
}

function shareOf(count: number, total: number): number {
  return total === 0 ? 0 : count / total;
}

/** The largest move between consecutive strikes, inside measures and across barlines. */
export function longestLeap(run: Run): number {
  return run.leap;
}

/** The most notes the hand holds down at once: those it strikes at a step together with those struck earlier that still sound, in its measure or an earlier one. */
export function mostHeld(run: Run): number {
  return run.held.most;
}

/** The hand's last two strikes, the last first. */
export function lastStrikes(run: Run): readonly Strike[] {
  return run.lastStrikes;
}

/**
 * Whether, of the last two measures in which the hand strikes, the earlier holds a single strike through its whole length,
 * and the later holds several, none of them through its whole length. A note tied into the first measure is not taken as struck there,
 * since it is held over from the phrase before.
 */
export function setsOffAfterHeldNote(isTiedIn: boolean, run: Run): boolean {
  const latest = run.striking[0];
  const earlier = run.striking[1];
  if (latest === undefined || earlier === undefined) return false;
  const [, lastPart] = latest;
  const [heldAt, held] = earlier;
  return (
    held.fillsAlone &&
    lastPart.strikes > 1 &&
    !lastPart.fillsAny &&
    !(isTiedIn && heldAt === 0)
  );
}

function leapBetween(
  [lowA, highA]: readonly [number, number],
  [lowB, highB]: readonly [number, number],
): number {
  return Math.max(Math.abs(lowB - lowA), Math.abs(highB - highA));
}

/**
 * Whether the hand ends on notes leading into the next phrase. Its last run of strikes can start in the second half of the last measure only when
 * the last measure has its last strike, the run starts there, and no earlier strike still sounds then.
 */
function endsOnPickup(lastSpan: Span, run: Run): boolean {
  const [last, ...earlier] = run.lastStrikes;
  if (last === undefined) return false;
  const runStart = run.latestRunStart;
  const runsInSecondHalf =
    runStart === undefined
      ? false
      : runStart > run.strikeEndBefore + tolerance &&
        PhraseEdges.isInSecondHalf(lastSpan, runStart);
  return PhraseEdges.endsOnPickupWith(
    lastSpan,
    runsInSecondHalf,
    last,
    earlier[0],
  );
}

function endsMidRun(lastSpan: Span, strikes: readonly Strike[]): boolean {
  const [last, before] = strikes;
  return last === undefined || before === undefined
    ? false
    : PhraseEdges.endsMidRunWith(lastSpan, last, before);
}

/** The value when there is one, and otherwise the fallback. */
function orElse<T>(
  fallback: T | undefined,
  value: T | undefined,
): T | undefined {
  return value !== undefined ? value : fallback;
}

function minimumOf(
  a: number | undefined,
  b: number | undefined,
): number | undefined {
  if (a !== undefined && b !== undefined) return Math.min(a, b);
  return b !== undefined ? b : a;
}

function boolToInt(flag: boolean): number {
  return flag ? 1 : 0;
}

/** Each measure's print, with pitches measured from the hand's first note. The prints are the measures', last first. */
function measurePrints(reversed: readonly Print[]): number[] {
  const prints = [...reversed].reverse();
  const reference = prints.find(
    (print) => print.firstMidi !== undefined,
  )?.firstMidi;
  return reference === undefined
    ? []
    : prints.map((print) => Fingerprint.measurePrint(reference, print));
}
