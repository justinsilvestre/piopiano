/**
 * The nine sight-reading levels, Initial and then 1 to 8, which follow the ABRSM piano sight-reading parameters for the Initial Grade and Grades 1 to 8.
 * A level is a number: the Initial level is 0, and Levels 1 to 8 are their own numbers.
 * A level is the patterns introduced up to it and the bounds an excerpt must keep to.
 */
import { clamp, idiv, modBy, range } from "#core/basics.ts";
import { member } from "#core/list.ts";
import * as Key from "#state/score/key.ts";
import type { Mode } from "#state/score/keySignature.ts";
import type { TimeSignature } from "#state/score/measure.ts";
import * as Measure from "#state/score/measure.ts";
import * as Melody from "#state/sightReading/melody.ts";
import * as Pattern from "#state/sightReading/pattern.ts";

/**
 * What an excerpt at a level may be. `lengths` are the measure counts it may have,
 * `keys` the key signatures as sharps (positive) or flats (negative) together with the mode,
 * and `maxNotesPerHand` the most notes one hand holds down at once.
 * `maxSpan` is the widest range one hand may cover in semitones, `maxLeap` the largest move between its consecutive notes,
 * `maxLegerLines` the most leger lines a note may be written on, and `maxNotesPerSecond` the most notes one hand may strike each second at the exercise's tempo, on average.
 * `maxPeakPerSecond` is the most times one hand may strike each second in the excerpt's busiest stretch of a half note's length, and `maxPeakBothHandsPerSecond` the same for both hands' strikes added together.
 * `shortestValue` is the shortest written note value allowed, in whole notes.
 * `needsUsualClefs` asks that the right hand read treble clef and the left hand bass clef throughout.
 * `needsPlainHands` asks that neither hand holds a note while it moves on, that the hands do not take turns off the beat,
 * that some hand plays on nearly every downbeat, and that it ends neither on a note from outside the key nor, in its lowest part and where nothing marks the end of a phrase, on the leading note.
 * It also asks that the hand carrying the melody starts and ends where a phrase does: after little rest, not on the end of the phrase before, and neither on notes leading into the next phrase nor in the middle of a run.
 * `needsVariedMelody` asks that the hand carrying the melody does not play one figure in most measures.
 * `needsKeyNotePosition` asks that each hand keeps between a key note and the fifth above it, so that its five fingers rest on the first five notes of the key.
 * `tempoBand` is the range of tempos, in quarter notes per minute, that a written tempo is brought into.
 * `lookTimeSeconds` is the time to look the excerpt over before playing,
 * and `timingToleranceBeats` how far from its beat a note may be played and still count as in time.
 */
export type Bounds = Readonly<{
  lengths: readonly number[];
  timeSignatures: readonly TimeSignature[];
  keys: readonly (readonly [number, Mode])[];
  maxNotesPerHand: number;
  maxSpan: number;
  maxLeap: number;
  maxLegerLines: number;
  maxNotesPerSecond: number;
  maxPeakPerSecond: number;
  maxPeakBothHandsPerSecond: number;
  shortestValue: number;
  needsUsualClefs: boolean;
  needsPlainHands: boolean;
  needsVariedMelody: boolean;
  needsKeyNotePosition: boolean;
  tempoBand: readonly [number, number];
  lookTimeSeconds: number;
  timingToleranceBeats: number;
}>;

/**
 * The measurements of an excerpt that a level's bounds are checked against.
 * A `mode` of `undefined` means that no key stands out in the notes, so the key signature must be allowed in both modes.
 * `tempoBpm` is the tempo written at its start, and `hands` the parts of the hands that play, the right hand first.
 * `ranges` are the lowest and highest MIDI numbers of each hand that plays.
 * `busiestHalfNote` is the most times both hands together strike within any half note's length, each hand's strike counting once,
 * and `closure`, from 0 to 1, how clearly the excerpt's end closes a phrase.
 */
export type Fit = Readonly<{
  measures: number;
  timeSignature: TimeSignature;
  fifths: number;
  mode: Mode | undefined;
  maxNotesPerHand: number;
  tempoBpm: number;
  hands: readonly HandFit[];
  ranges: readonly (readonly [number, number])[];
  busiestHalfNote: number;
  closure: number;
}>;

/**
 * The measurements of one hand's part. `span` is the range between its lowest and highest notes in semitones,
 * `longestLeap` the largest move between its consecutive notes or chords, `notesPerMeasure` the notes it strikes per full measure,
 * and `legerLines` the most leger lines any of its notes is written on.
 * `isInUsualClef` tells whether its staff stays in treble clef for the right hand, or in bass clef for the left.
 * `distinctPitches` counts the different pitches it plays, and `repeatedMeasures` the measures it plays exactly as an earlier measure of the excerpt.
 * `busiestHalfNote` is the most times it strikes within any half note's length, a chord counting once,
 * and `shortestValue` its shortest written note value in whole notes.
 * `offBeatAlone` is the share of its strikes that fall off the beat while the other hand sounds nothing,
 * and `movesWhileHolding` the times it strikes while still holding a note struck earlier, as when one hand plays two voices.
 * `restShare` is the share of the excerpt's length in which it sounds nothing, and `silentDownbeats` the full measures on whose downbeat it sounds nothing.
 * `endsOnChromatic` tells that its last notes include one from outside the key, and `endsOnLeadingNote` that the lowest of them is the key's leading note.
 * `stepwiseShare` is the share of its moves to a new pitch that go by step, and `commonestFigure` the most measures that play the same figure, moved to any pitch.
 * `leadingRest` is how long, as a share of a measure, it sounds nothing at the start; `startsOnTail` tells that it opens with the last note of the phrase before,
 * `endsOnPickup` that it ends with notes leading into the next phrase, and `endsMidRun` that it stops in the middle of a run.
 * `measurePrints` identify the music of each of its measures whatever its key.
 */
export type HandFit = Readonly<{
  span: number;
  longestLeap: number;
  notesPerMeasure: number;
  legerLines: number;
  isInUsualClef: boolean;
  distinctPitches: number;
  repeatedMeasures: number;
  busiestHalfNote: number;
  shortestValue: number;
  offBeatAlone: number;
  movesWhileHolding: number;
  restShare: number;
  silentDownbeats: number;
  endsOnChromatic: boolean;
  endsOnLeadingNote: boolean;
  stepwiseShare: number;
  commonestFigure: number;
  leadingRest: number;
  startsOnTail: boolean;
  endsOnPickup: boolean;
  endsMidRun: boolean;
  measurePrints: readonly number[];
}>;

/** The Initial level. */
export const first = 0;

export const last = 8;

/** Every level, the Initial level first. */
export const all: readonly number[] = range(first, last);

/** The name a level is shown by, such as "Initial" or "Level 3". */
export function name(level: number): string {
  if (level <= first) return "Initial";
  return `Level ${level}`;
}

/** The bounds of a level; a number outside the levels is taken as the nearest level. */
export function bounds(level: number): Bounds {
  return boundsByLevel[clamp(first, last, level)] ?? boundsAt(last);
}

function boundsAt(clamped: number): Bounds {
  return {
    lengths: lengthsAt(clamped),
    timeSignatures: upTo(clamped, timeSignaturesAdded),
    keys: upTo(clamped, keysAdded),
    maxNotesPerHand: notesPerHandAt(clamped),
    maxSpan: limitAt(clamped, spanLimits),
    maxLeap: limitAt(clamped, leapLimits),
    maxLegerLines: limitAt(clamped, legerLineLimits),
    maxNotesPerSecond: limitAt(clamped, speedLimits),
    maxPeakPerSecond: limitAt(clamped, peakLimits),
    maxPeakBothHandsPerSecond: limitAt(clamped, peakBothHandsLimits),
    shortestValue: shortestValueAt(clamped),
    needsUsualClefs: clamped <= 3,
    needsPlainHands: clamped <= 3,
    needsVariedMelody: clamped <= 2,
    needsKeyNotePosition: clamped === first,
    tempoBand: tempoBandAt(clamped),
    lookTimeSeconds: 30,
    timingToleranceBeats: toleranceAt(clamped),
  };
}

/**
 * Whether an excerpt with the given pattern ids and measurements fits a level.
 * Every pattern must be introduced at the level or below; an unknown id never fits.
 * Every hand that plays must keep within the level's limits, and one of them must carry a tune.
 * Up to Level 3 the excerpt must also be plain in the ways `Bounds.needsPlainHands` describes.
 * At the Initial level each hand must also keep between the key note and the fifth above it, so an excerpt whose key is not found does not fit.
 * At Level 2 and below an excerpt in 2/4 has four or eight measures and any other has four.
 * ABRSM asks for six measures of 2/4, but music is seldom phrased in sixes, so too few excerpts would fit.
 */
export function fits(level: number, ids: readonly string[], fit: Fit): boolean {
  return fitsShape(level, fit) && fitsAsWritten(level, ids, fit);
}

/** Whether an excerpt's length and time signature, which no adaptation changes, are allowed at a level. */
export function fitsShape(level: number, fit: Fit): boolean {
  const given = bounds(level);
  return (
    lengthsFor(level, fit.timeSignature, given).includes(fit.measures) &&
    given.timeSignatures.some((each) =>
      Measure.isSameTimeSignature(fit.timeSignature, each),
    )
  );
}

/** Whether music with the given pattern ids and measurements keeps to a level's bounds, whatever its length. */
function fitsAsWritten(
  level: number,
  ids: readonly string[],
  fit: Fit,
): boolean {
  const given = bounds(level);
  const tempo = tempoFor(level, fit.tempoBpm);
  return (
    fit.maxNotesPerHand <= given.maxNotesPerHand &&
    member(fit.timeSignature, given.timeSignatures) &&
    modesOf(fit).every((mode) => member([fit.fifths, mode], given.keys)) &&
    ids.every((id) => isIntroducedBy(level, id)) &&
    fit.hands.every((hand) =>
      keepsWithin(given, tempo, fit.timeSignature, hand),
    ) &&
    strikesPerSecond(tempo, fit.busiestHalfNote) <=
      given.maxPeakBothHandsPerSecond &&
    (isPlain(fit) || !given.needsPlainHands) &&
    (isVaried(fit) || !given.needsVariedMelody) &&
    (isInKeyNotePosition(fit) || !given.needsKeyNotePosition) &&
    fit.hands.some((hand) => carriesTune(level, fit.measures, hand))
  );
}

function modesOf(fit: Fit): readonly Mode[] {
  return fit.mode === undefined ? ["Major", "Minor"] : [fit.mode];
}

function keepsWithin(
  given: Bounds,
  tempo: number,
  timeSignature: TimeSignature,
  hand: HandFit,
): boolean {
  return (
    hand.span <= given.maxSpan &&
    hand.longestLeap <= given.maxLeap &&
    hand.legerLines <= given.maxLegerLines &&
    perSecond(tempo, timeSignature, hand.notesPerMeasure) <=
      given.maxNotesPerSecond &&
    strikesPerSecond(tempo, hand.busiestHalfNote) <= given.maxPeakPerSecond &&
    hand.shortestValue >= given.shortestValue - 1.0e-6 &&
    (hand.isInUsualClef || !given.needsUsualClefs)
  );
}

/**
 * Turns a number of notes per measure into notes per second at a tempo in quarter notes a minute.
 * A tempo below 40 quarter notes a minute is taken as 40, since some files give none.
 */
function perSecond(
  tempo: number,
  timeSignature: TimeSignature,
  perMeasure: number,
): number {
  const quarters = (timeSignature.beats * 4) / timeSignature.beatType;
  return (perMeasure * Math.max(40, tempo)) / (quarters * 60);
}

/** Turns the strikes within a half note's length into strikes per second at a tempo in quarter notes a minute, which is never taken as below 40. */
function strikesPerSecond(tempo: number, strikes: number): number {
  return (strikes * Math.max(40, tempo)) / 120;
}

/**
 * Whether the hands, given right hand first, are plain enough for the first levels:
 * no hand plays two voices, the hands do not take turns off the beat, some hand sounds on the downbeat of all but one measure in four,
 * no hand ends on a note from outside the key, and the lowest hand does not end on the leading note unless the excerpt's end closes a phrase.
 */
function isPlain({ measures, hands, closure }: Fit): boolean {
  return (
    hands.every(
      (hand) => hand.movesWhileHolding === 0 && !hand.endsOnChromatic,
    ) &&
    (hands.length < 2 ||
      hands.every((hand) => hand.offBeatAlone <= mostOffBeatAlone)) &&
    hands.some(
      (hand) => hand.silentDownbeats <= Math.max(1, idiv(measures, 4)),
    ) &&
    (closure >= leastPhraseClosure ||
      !hands
        .slice(Math.max(0, hands.length - 1))
        .some((hand) => hand.endsOnLeadingNote)) &&
    melodyOf(hands).every(keepsToPhrase)
  );
}

/** Whether every hand keeps between one of the key notes and the fifth above it. An excerpt whose mode is not found has no key note. */
function isInKeyNotePosition(fit: Fit): boolean {
  if (fit.mode === undefined) return false;
  const keyNote = Key.pitchClassOf(
    Key.fromSignature(fit.mode, fit.fifths).tonic,
  );
  return fit.ranges.every((range) => isInPositionFrom(keyNote, range));
}

/** Whether a range of MIDI numbers lies between a note of the given pitch class and the perfect fifth above it. */
function isInPositionFrom(
  keyNote: number,
  [low, high]: readonly [number, number],
): boolean {
  return high - (low - modBy(12, low - keyNote)) <= 7;
}

/** Whether the hand starts and ends where a phrase does. */
function keepsToPhrase(hand: HandFit): boolean {
  return (
    hand.leadingRest <= mostLeadingRest + 1.0e-6 &&
    !hand.startsOnTail &&
    !hand.endsOnPickup &&
    !hand.endsMidRun
  );
}

/** The most rest, as a share of a measure, before the melody starts. */
const mostLeadingRest = 0.5;

/** Whether the hand carrying the melody plays some figure in no more than half of the measures. */
function isVaried(fit: Fit): boolean {
  return melodyOf(fit.hands).every(
    (hand) => hand.commonestFigure * 2 <= fit.measures,
  );
}

/** The hand that carries the melody, given the hands that play, the right hand first. */
function melodyOf(hands: readonly HandFit[]): readonly HandFit[] {
  const [right, left] = hands;
  if (hands.length === 2 && right !== undefined && left !== undefined)
    return Melody.melodyHand(right, left) === "LeftHand" ? [left] : [right];
  return hands;
}

/** Beyond this share of a hand's strikes falling off the beat while the other hand is silent, the hands take turns rather than play together. */
const mostOffBeatAlone = 0.5;

/** An excerpt with at least this closure ends where a phrase can end: on a long note or a rest, at a double bar, or where the signature changes. */
const leastPhraseClosure = 0.3;

/**
 * Whether a hand's part, over the given number of measures, has enough notes and different pitches, and few enough repeated measures,
 * to be read as a tune rather than as an accompanying figure, a drone, or a few held notes, and sounds for most of the excerpt.
 * One measure in four may repeat an earlier one.
 */
function carriesTune(level: number, measures: number, hand: HandFit): boolean {
  return (
    hand.distinctPitches >= fewestPitchesInTune(level) &&
    hand.restShare <= mostRestInTune &&
    hand.notesPerMeasure >= fewestNotesPerMeasureInTune &&
    hand.repeatedMeasures <= Math.max(1, idiv(measures, 4))
  );
}

/** The fewest different pitches a tune plays at a level. At the Initial level, where a hand keeps to the first five notes of the key, three are enough. */
function fewestPitchesInTune(level: number): number {
  return level === first ? 3 : 4;
}

const mostRestInTune = 0.25;

const fewestNotesPerMeasureInTune = 1.5;

/** The tempo for an exercise at a level, from the tempo written in its source: never above the level's band and never faster than written. */
export function tempoFor(level: number, written: number): number {
  return Math.min(written, bounds(level).tempoBand[1]);
}

/** The ids of the patterns introduced at a level and practiced, in catalog order. */
export function patternIds(level: number): readonly string[] {
  return Pattern.practicedAt(level).map((pattern) => pattern.id);
}

export function description(level: number): string {
  switch (clamp(first, last, level)) {
    case 0:
      return "Four short measures, one hand at a time, in C major or D minor, with the hand on the first five notes of the key.";

    case 1:
      return "Adds 3/4 time, G and F major, A minor, dotted half notes, and any five-finger position.";

    case 2:
      return "Hands together, with whole notes, dotted quarter notes, and ties.";

    case 3:
      return "Up to eight measures, with two-note chords, sixteenth notes, and moving hand positions.";

    case 4:
      return "About eight measures, with pickups, chromatic notes, and 6/8 time.";

    case 5:
      return "Eight to twelve measures, with syncopation and four-part chords in keys up to four sharps or flats.";

    case 6:
      return "Twelve to sixteen measures, with triplets, clef changes, and five-beat measures.";

    case 7:
      return "Sixteen to twenty measures, with tempo changes, octave signs, and seven-beat measures.";

    default:
      return "Up to a page, with three-note chords, ornaments, and keys up to five sharps or flats.";
  }
}

function isIntroducedBy(level: number, id: string): boolean {
  const pattern = Pattern.byId(id);
  return pattern === undefined ? false : pattern.level <= level;
}

function lengthsFor(
  level: number,
  timeSignature: TimeSignature,
  given: Bounds,
): readonly number[] {
  if (level > 2) return given.lengths;
  if (Measure.isSameTimeSignature(timeSignature, { beats: 2, beatType: 4 }))
    return [4, 8];
  return [4];
}

/** Gathers what the first levels add, up to and including the given level. */
function upTo<T>(level: number, added: readonly (readonly T[])[]): T[] {
  return added.slice(0, Math.max(0, level + 1)).flat();
}

function lengthsAt(level: number): readonly number[] {
  switch (level) {
    case 0:
      return [4, 8];

    case 1:
      return [4, 8];

    case 2:
      return [4, 8];

    case 3:
      return range(4, 8);

    case 4:
      return range(7, 9);

    case 5:
      return range(8, 12);

    case 6:
      return range(12, 16);

    case 7:
      return range(16, 20);

    default:
      return range(20, 32);
  }
}

function time(beats: number, beatType: number): TimeSignature {
  return { beats, beatType };
}

/** The keys a level adds to those of the levels below, as key signatures with their mode. */
export function newKeys(level: number): readonly (readonly [number, Mode])[] {
  return keysAdded[clamp(first, last, level)] ?? [];
}

/** A level's limit, from the limits of the Initial level and Levels 1 to 8 in order. */
function limitAt(level: number, limits: readonly number[]): number {
  return limits[Math.max(0, level)] ?? 0;
}

function notesPerHandAt(level: number): number {
  if (level < 3) return 1;
  if (level < 8) return 2;
  return 3;
}

/**
 * The shortest note value allowed, in whole notes, which is the shortest that the level's patterns introduce:
 * eighth notes at Level 2 and below, sixteenth notes from Level 3, and thirty-second notes at Level 8.
 */
function shortestValueAt(level: number): number {
  if (level < 3) return 0.125;
  if (level < 8) return 0.0625;
  return 0.03125;
}

/** Level 8 plays at the written tempo, so its band has no practical upper limit. */
function tempoBandAt(level: number): readonly [number, number] {
  switch (level) {
    case 0:
      return [60, 72];

    case 1:
      return [60, 72];

    case 2:
      return [63, 80];

    case 3:
      return [66, 88];

    case 4:
      return [72, 96];

    case 5:
      return [76, 108];

    case 6:
      return [80, 120];

    case 7:
      return [84, 132];

    default:
      return [88, 1000];
  }
}

function toleranceAt(level: number): number {
  switch (level) {
    case 0:
      return 0.5;

    case 1:
      return 0.5;

    case 2:
      return 0.4;

    case 3:
      return 0.33;

    case 4:
      return 0.28;

    case 5:
      return 0.22;

    case 6:
      return 0.18;

    case 7:
      return 0.15;

    default:
      return 0.125;
  }
}

const timeSignaturesAdded = [
  [time(2, 4), time(4, 4)],
  [time(3, 4)],
  [],
  [time(3, 8)],
  [time(6, 8)],
  [],
  [time(9, 8), time(5, 8), time(5, 4)],
  [time(7, 8), time(7, 4)],
  [time(12, 8)],
] satisfies readonly (readonly TimeSignature[])[];

/**
 * Each level's new keys: C, D minor; then G, F, A minor; then D, E minor, G minor; then A, B flat, E flat, B minor;
 * then E, A flat, F sharp minor, C minor; then C sharp minor, F minor; then B, D flat.
 */
const keysAdded = [
  [
    [0, "Major"],
    [-1, "Minor"],
  ],
  [
    [1, "Major"],
    [-1, "Major"],
    [0, "Minor"],
  ],
  [
    [2, "Major"],
    [1, "Minor"],
    [-2, "Minor"],
  ],
  [
    [3, "Major"],
    [-2, "Major"],
    [-3, "Major"],
    [2, "Minor"],
  ],
  [],
  [
    [4, "Major"],
    [-4, "Major"],
    [3, "Minor"],
    [-3, "Minor"],
  ],
  [
    [4, "Minor"],
    [-4, "Minor"],
  ],
  [],
  [
    [5, "Major"],
    [-5, "Major"],
  ],
] satisfies readonly (readonly (readonly [number, Mode])[])[];

/** The widest range of one hand, in semitones. Level 2 and below keep to a five-finger position. */
const spanLimits = [7, 7, 7, 12, 17, 18, 22, 26, 31];

/** The largest leap in one hand, in semitones. */
const leapLimits = [7, 7, 7, 12, 14, 15, 17, 19, 24];

const legerLineLimits = [0, 0, 0, 2, 2, 3, 3, 4, 5];

/** The most notes one hand strikes each second. */
const speedLimits = [3, 3, 3.5, 4.5, 5.5, 6.5, 7.5, 9, 11];

/** The most times one hand strikes each second in the busiest stretch of a half note's length. */
const peakLimits = [4, 4, 4.5, 5, 7, 8.5, 10, 12, 14];

/** The most strikes of both hands together each second in the busiest stretch of a half note's length. */
const peakBothHandsLimits = [4.5, 4.5, 5, 5.5, 10, 13, 16, 20, 24];

/** The bounds of every level, worked out once, since fitting excerpts to levels asks for them many times. */
const boundsByLevel: readonly Bounds[] = all.map(boundsAt);
