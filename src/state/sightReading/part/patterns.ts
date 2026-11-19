import { idiv, modBy } from "#core/basics.ts";
import { equals } from "#core/equals.ts";
import { map2, maximum, minimum } from "#core/list.ts";
import type { Hand } from "#state/score/hand.ts";
import type { Key } from "#state/score/key.ts";
import type { Mode } from "#state/score/keySignature.ts";
import type { Step } from "#state/score/step.ts";
import type { Struck } from "#state/sightReading/detect.ts";
import * as Detect from "#state/sightReading/detect.ts";
import * as DetectPitch from "#state/sightReading/detectPitch.ts";
import * as DetectTexture from "#state/sightReading/detectTexture.ts";
import * as DetectTiming from "#state/sightReading/detectTiming.ts";
import * as HandPatterns from "#state/sightReading/part/handPatterns.ts";
import type { Detector } from "#state/sightReading/pattern.ts";
import * as Pattern from "#state/sightReading/pattern.ts";

/**
 * What finding the patterns of the catalog needs from the music of one measure, so that the patterns in a run of measures can be found from their parts
 * with the result that `SightReading.Pattern.present` gives for all their steps, or for one hand's part of them alone.
 * The steps of each part are a measure's, in time order.
 */

/**
 * What the measure holds: `bothBits` has a bit for each pattern tested on each struck note, set when a note passes the test with both hands' notes in view;
 * then what it holds for each hand, its first and last steps, the time of its last step,
 * and the index of the first step after the first at which the tempo changes.
 */
export type Patterns = Readonly<{
  bothBits: readonly number[];
  right: Side;
  left: Side;
  first: Step | undefined;
  last: Step | undefined;
  lastTime: number;
  tempoChange: number | undefined;
}>;

/**
 * One hand's share of a measure. `struckBits` has a bit for each pattern tested on each struck note, set when one of the hand's notes passes the test
 * in the hand's part alone, without the other hand's notes.
 * `accidentals` are its struck notes with an accidental, the only ones that the patterns depending on the key can cover besides the key patterns,
 * and `pitchClasses` the pitch classes of its struck notes as a bit set, which the key patterns need.
 * `soundsUntil` is when its last note or rest ends, and `latestStruck` the highest index of a step at which it strikes a note.
 */
export type Side = Readonly<{
  struckBits: readonly number[];
  accidentals: readonly Struck[];
  pitchClasses: number;
  hand: HandPatterns.HandPatterns;
  soundsUntil: number;
  latestStruck: number | undefined;
}>;

/** The tests of the patterns tested on each struck note, in catalog order. */
const eachStruck: readonly ((struck: Struck) => boolean)[] =
  Pattern.catalog.flatMap((pattern) => {
    const detector = Pattern.detectorFor(pattern.id);
    return detector.kind === "EachStruck" ? [detector.value] : [];
  });

const bitsPerWord = 30;

const wordCount = idiv(eachStruck.length, bitsPerWord) + 1;

/** The place of the four-part chords among the patterns tested on each struck note. */
const fourPartPosition: number = Pattern.catalog
  .filter((pattern) => isEachStruck(Pattern.detectorFor(pattern.id)))
  .findIndex((pattern) => pattern.id === "four-part-chords");

export function ofSteps(steps: readonly Step[]): Patterns {
  const struck = Detect.struck(steps);
  const right = sideOf("RightHand", struck, steps);
  const left = sideOf("LeftHand", struck, steps);
  return {
    bothBits: bothBitsOf(steps, right.struckBits, left.struckBits),
    right,
    left,
    first: steps[0],
    last: steps[steps.length - 1],
    lastTime: steps.reduce(
      (latest, step) => Math.max(step.timestamp, latest),
      0,
    ),
    tempoChange: earliestMarked(
      map2(
        (previous, step) =>
          [DetectTiming.isTempoChange(previous, step), step.index] as const,
        steps,
        steps.slice(1),
      ),
    ),
  };
}

function sideOf(
  hand: Hand,
  allStruck: readonly Struck[],
  steps: readonly Step[],
): Side {
  const struck = allStruck.filter((each) => each.note.hand === hand);
  return {
    struckBits: bitsOf(struck).map((word, position) =>
      clearBit(fourPartPosition, position, word),
    ),
    accidentals: struck.filter(DetectPitch.hasAccidental),
    pitchClasses: DetectPitch.pitchClassesOf(struck),
    hand: HandPatterns.ofSteps(hand, steps),
    soundsUntil: steps.reduce(
      (until, step) => Math.max(until, step.timestamp + longest(hand, step)),
      0,
    ),
    latestStruck: maximum(struck.map((each) => each.step.index)),
  };
}

function earliestMarked(
  marked: readonly (readonly [boolean, number])[],
): number | undefined {
  return minimum(
    marked.filter(([isMarked]) => isMarked).map(([, index]) => index),
  );
}

function longest(hand: Hand, step: Step): number {
  return (
    maximum([
      ...step.rests
        .filter((rest) => rest.hand === hand)
        .map((rest) => rest.durationWholeNotes),
      ...step.notes
        .filter((note) => note.hand === hand)
        .map((note) => note.durationWholeNotes),
    ]) ?? 0
  );
}

/** The bits of the patterns that some of the struck notes pass the test of. */
function bitsOf(struck: readonly Struck[]): number[] {
  const empty = new Array<number>(wordCount).fill(0);
  if (struck.length === 0) return empty;
  let words = empty;
  eachStruck.forEach((isCovered, position) => {
    if (struck.some(isCovered)) {
      words = words.map((value, word) => setBit(position, word, value));
    }
  });
  return words;
}

/** The bits of both hands together: those of either hand, and the four-part chords, which only the two hands together make. */
function bothBitsOf(
  steps: readonly Step[],
  right: readonly number[],
  left: readonly number[],
): number[] {
  const either = map2((a, b) => a | b, right, left);
  return steps.some((step) =>
    step.notes.some((note) => DetectTexture.isInFourPartStep({ step, note })),
  )
    ? either.map((value, word) => setBit(fourPartPosition, word, value))
    : either;
}

function isEachStruck(detector: Detector): boolean {
  return detector.kind === "EachStruck";
}

function setBit(position: number, word: number, value: number): number {
  return word === idiv(position, bitsPerWord)
    ? value | (1 << modBy(bitsPerWord, position))
    : value;
}

function clearBit(position: number, word: number, value: number): number {
  return word === idiv(position, bitsPerWord)
    ? value & ~(1 << modBy(bitsPerWord, position))
    : value;
}

function isSet(bits: readonly number[], position: number): boolean {
  const word = bits[Math.max(0, idiv(position, bitsPerWord))];
  return (
    word !== undefined && (word & (1 << modBy(bitsPerWord, position))) !== 0
  );
}

/**
 * What finding the patterns of a run of measures needs: the bits found with both hands in view, what is found so far for each hand, the first measure's part and where the second starts,
 * which tells a pickup, the last step so far, the earliest step at which the tempo changes,
 * and whether both hands strike in one measure.
 */
export type Run = Readonly<{
  bothBits: readonly number[];
  right: SideRun;
  left: SideRun;
  first: Patterns | undefined;
  secondStart: number | undefined;
  last: Step | undefined;
  tempoChange: number | undefined;
  isTogether: boolean;
}>;

/**
 * One hand's share of a run: the bits of the patterns found on its struck notes, its struck notes with accidentals, measure by measure, latest first,
 * the pitch classes of its struck notes as a bit set, what its strikes one after another hold, and the latest step at which it strikes.
 */
export type SideRun = Readonly<{
  bits: readonly number[];
  accidentals: readonly (readonly Struck[])[];
  pitchClasses: number;
  hand: HandPatterns.Run;
  latestStruck: number | undefined;
}>;

const startSide = {
  bits: new Array<number>(wordCount).fill(0),
  accidentals: [],
  pitchClasses: 0,
  hand: HandPatterns.start,
  latestStruck: undefined,
} satisfies SideRun;

export const start = {
  bothBits: new Array<number>(wordCount).fill(0),
  right: startSide,
  left: startSide,
  first: undefined,
  secondStart: undefined,
  last: undefined,
  tempoChange: undefined,
  isTogether: false,
} satisfies Run;

/** Adds the next measure's part to a run. */
export function add(part: Patterns, run: Run): Run {
  const striking = (["RightHand", "LeftHand"] satisfies Hand[]).filter((hand) =>
    strikesIn(sideIn(hand, part)),
  );
  const atBarline =
    run.last !== undefined &&
    part.first !== undefined &&
    DetectTiming.isTempoChange(run.last, part.first)
      ? part.first.index
      : undefined;
  return {
    bothBits: map2((a, b) => a | b, part.bothBits, run.bothBits),
    right: addSide(part.right, run.right),
    left: addSide(part.left, run.left),
    first: orElse(part, run.first),
    secondStart:
      run.first !== undefined && run.secondStart === undefined
        ? part.first?.measureStart
        : run.secondStart,
    last: part.last,
    tempoChange: minimum(
      [run.tempoChange, atBarline, part.tempoChange].filter(
        (index) => index !== undefined,
      ),
    ),
    isTogether: run.isTogether || striking.length === 2,
  };
}

function addSide(side: Side, run: SideRun): SideRun {
  return {
    bits: map2((a, b) => a | b, side.struckBits, run.bits),
    accidentals:
      side.accidentals.length === 0
        ? run.accidentals
        : [side.accidentals, ...run.accidentals],
    pitchClasses: side.pitchClasses | run.pitchClasses,
    hand: HandPatterns.add(side.hand, run.hand),
    latestStruck: orElseMaybe(run.latestStruck, side.latestStruck),
  };
}

function orElse<T>(value: T, found: T | undefined): T {
  return found !== undefined ? found : value;
}

function orElseMaybe<T>(
  fallback: T | undefined,
  value: T | undefined,
): T | undefined {
  return value !== undefined ? value : fallback;
}

/**
 * The ids of the patterns present in the given hands' parts of a run of measures, in catalog order.
 * The key is the one worked out from the notes of those hands, and the excerpt's key the one worked out from the notes of both.
 */
export function present(
  excerptKey: Key | undefined,
  key: Key | undefined,
  hands: readonly Hand[],
  run: Run,
): string[] {
  const sides = hands.map((hand) => sideRunIn(hand, run));
  const firstStep = run.first?.first;
  const combined = {
    key,
    excerptKey: sides.some((side) => side.latestStruck !== undefined)
      ? Pattern.keyOfHand(
          firstStep === undefined ? [] : [firstStep],
          excerptKey,
          key,
        )
      : undefined,
    run,
    isBothHands: hands.length === 2,
    sides,
    hands: sides.map((side) => side.hand),
    firstSides:
      run.first === undefined
        ? []
        : hands.map((hand) => sideIn(hand, run.first as Patterns)),
    bits:
      hands.length === 2
        ? run.bothBits
        : sides.reduce<readonly number[]>(
            (bits, side) => map2((a, b) => a | b, side.bits, bits),
            new Array<number>(wordCount).fill(0),
          ),
  } satisfies Combined;
  let counts: Counts = { struck: 0, rests: 0, pairs: 0 };
  const ids: string[] = [];
  for (const [id, detector] of detectors) {
    const [isFound, next] = find(combined, counts, id, detector);
    counts = next;
    if (isFound) ids.push(id);
  }
  return ids;
}

/** The pitch classes struck by the given hands in a run, as a bit set with bit 0 for C. */
export function pitchClasses(hands: readonly Hand[], run: Run): number {
  return hands.reduce(
    (bits, hand) => bits | sideRunIn(hand, run).pitchClasses,
    0,
  );
}

function pitchClassesIn(combined: Combined): number {
  return combined.sides.reduce((bits, side) => bits | side.pitchClasses, 0);
}

function sideIn(hand: Hand, part: Patterns): Side {
  return hand === "RightHand" ? part.right : part.left;
}

function sideRunIn(hand: Hand, run: Run): SideRun {
  return hand === "RightHand" ? run.right : run.left;
}

/**
 * The key found from the notes of the hands looked at, and the excerpt's key, as `SightReading.Pattern.keyOfExcerpt` gives it, when those hands strike any notes;
 * the run and, for the hands looked at: whether both are, what is found for each, its strikes one after another, its share of the first measure,
 * and the bits of all their struck notes.
 */
type Combined = Readonly<{
  key: Key | undefined;
  excerptKey: readonly [number, Mode] | undefined;
  run: Run;
  isBothHands: boolean;
  sides: readonly SideRun[];
  hands: readonly HandPatterns.Run[];
  firstSides: readonly Side[];
  bits: readonly number[];
}>;

/** How many patterns have been passed of each kind that keeps its parts in a list, so that the next one's place in its list is known. */
type Counts = Readonly<{
  struck: number;
  rests: number;
  pairs: number;
}>;

/** Each pattern's id with its detector, in catalog order. */
const detectors: readonly (readonly [string, Detector])[] = Pattern.catalog.map(
  (pattern) => [pattern.id, Pattern.detectorFor(pattern.id)] as const,
);

function find(
  combined: Combined,
  counts: Counts,
  id: string,
  detector: Detector,
): readonly [boolean, Counts] {
  switch (detector.kind) {
    case "EachStruck":
      return [
        isSet(combined.bits, counts.struck),
        { ...counts, struck: counts.struck + 1 },
      ];
    case "EachStruckInKey":
      return [
        combined.sides.some((side) =>
          side.accidentals.some((struck) =>
            struck.some((each) => detector.value(combined.key, each)),
          ),
        ),
        counts,
      ];
    case "InKey":
      return [
        equals(combined.excerptKey, detector.value) &&
          Pattern.hasKeyNotes(detector.value[0], pitchClassesIn(combined)),
        counts,
      ];
    case "AfterRests":
      return [
        combined.hands.some((hand) =>
          HandPatterns.hasRestBefore(counts.rests, hand),
        ),
        { ...counts, rests: counts.rests + 1 },
      ];
    case "DottedPair":
      return [
        combined.hands.some((hand) =>
          HandPatterns.hasDottedPair(counts.pairs, hand),
        ),
        { ...counts, pairs: counts.pairs + 1 },
      ];
    case "Notes":
      return [hasNotes(id, combined), counts];
  }
}

/** The ids of the patterns found by looking at an excerpt as a whole, all of which `hasNotes` knows. */
export const wholeExcerptIds = [
  "eighth-notes",
  "eighth-note-runs",
  "ties",
  "hands-together",
  "two-note-chords",
  "outside-five-finger-position",
  "leaps-beyond-a-fifth",
  "pickup",
  "clef-changes",
  "tempo-changes",
  "double-notes",
  "three-part-chords",
] satisfies string[];

function hasNotes(id: string, combined: Combined): boolean {
  switch (id) {
    case "eighth-notes":
      return combined.hands.some(HandPatterns.hasEighthsInPairs);
    case "eighth-note-runs":
      return combined.hands.some(HandPatterns.hasEighthsInFours);
    case "ties":
      return combined.hands.some(HandPatterns.hasTie);
    case "pickup":
      return hasPickup(combined);
    case "hands-together":
      return combined.isBothHands && combined.run.isTogether;
    case "two-note-chords":
      return combined.hands.some(HandPatterns.hasTwoNoteChord);
    case "double-notes":
      return combined.hands.some(HandPatterns.hasDoubleNotes);
    case "three-part-chords":
      return combined.hands.some(HandPatterns.hasThickChord);
    case "clef-changes":
      return combined.hands.some(HandPatterns.hasClefChange);
    case "outside-five-finger-position":
      return combined.hands.some((hand) => spanOf(hand) > fifth);
    case "leaps-beyond-a-fifth":
      return combined.hands.some(HandPatterns.hasLeap);
    case "tempo-changes":
      return hasTempoChange(combined);
    default:
      return false;
  }
}

const fifth = 7;

function spanOf(hand: HandPatterns.Run): number {
  const range = HandPatterns.struckRange(hand);
  return range === undefined ? 0 : range[1] - range[0];
}

function strikesIn(side: Side): boolean {
  return side.latestStruck !== undefined;
}

/** Whether the first measure begins after its downbeat or is short, judged by where the next measure starts, or else by where its last sound ends. */
function hasPickup(combined: Combined): boolean {
  const first = combined.run.first;
  if (first === undefined) return false;
  return (
    combined.firstSides.some(strikesIn) &&
    (first.first === undefined
      ? false
      : DetectTexture.isShort(
          first.first,
          combined.run.secondStart ??
            combined.firstSides.reduce(
              (until, side) => Math.max(side.soundsUntil, until),
              first.lastTime,
            ),
        ))
  );
}

/** Whether the tempo changes, inside a measure or at a barline, at or before the last step at which the hands looked at strike a note, counted by step index. */
function hasTempoChange(combined: Combined): boolean {
  const latest = maximum(
    combined.sides.flatMap((side) =>
      side.latestStruck === undefined ? [] : [side.latestStruck],
    ),
  );
  const change = combined.run.tempoChange;
  return change !== undefined && latest !== undefined
    ? change <= latest
    : false;
}
