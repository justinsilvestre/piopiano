/**
 * Fits a candidate excerpt to a level, adapting it when the intact excerpt does not fit.
 * Adaptations are tried in order of preference: none, then a transposition, then one hand only, then both.
 * At the first levels, music that still does not fit is then tried again in the same order with each variant of its music, the lightest change first:
 * as written, with only the right hand's top line, with its note values doubled, and with both changes,
 * each first alone, then with its ornaments or the inner notes of chords of three or more taken away (each alone, then both), then with one hand moved by an octave, alone and then with each of those removals.
 */

import { modBy } from "#core/basics.ts";
import { sortBy } from "#core/compare.ts";
import { breakAt, filterMap, member, unique } from "#core/list.ts";
import type { Hand } from "#state/score/hand.ts";
import * as Key from "#state/score/key.ts";
import type { Mode } from "#state/score/keySignature.ts";
import type {
  Candidate,
  HandPatternIds,
  Variant,
} from "#state/sightReading/analysis.ts";
import * as Analysis from "#state/sightReading/analysis.ts";
import * as Augmentation from "#state/sightReading/augmentation.ts";
import * as DetectPitch from "#state/sightReading/detectPitch.ts";
import type { Adaptation } from "#state/sightReading/exercise.ts";
import type { HandFit } from "#state/sightReading/level.ts";
import * as Level from "#state/sightReading/level.ts";
import * as Melody from "#state/sightReading/melody.ts";
import * as Pattern from "#state/sightReading/pattern.ts";
import * as PieceGradeTable from "#state/sightReading/pieceGradeTable.ts";
import type { Segment } from "#state/sightReading/segment.ts";

/**
 * The adaptations that make a candidate fit, and the ids of the patterns it is expected to contain once adapted.
 */
export type Fitted = Readonly<{
  adaptations: readonly Adaptation[];
  patternIds: readonly string[];
}>;

type Adapted = Readonly<{
  candidate: Candidate;
  adaptations: readonly Adaptation[];
}>;

/**
 * The first way of fitting the candidate to the level, or nothing when no adaptation makes it fit.
 */
export function toLevel(
  level: number,
  candidate: Candidate,
): Fitted | undefined {
  const readings = readingsAt(level, candidate);
  if (
    readings.some((each) =>
      Level.fitsShape(level, Analysis.fit(each.candidate)),
    )
  ) {
    return firstFitting(
      level,
      (adapted) => [adapted],
      (adapted) => transpositions(level, adapted),
      readings,
    );
  }
  return undefined;
}

/**
 * The highest level at which the top voice and augmentation are offered.
 */
const variantLevel = 3;

/**
 * The ways of reading the candidate's music at a level before any transposition or choice of hand, the plainest first:
 * as written, and at the first levels as each of its variants.
 */
function readingsAt(level: number, candidate: Candidate): readonly Adapted[] {
  const intact = { candidate, adaptations: [] } satisfies Adapted;
  if (level > variantLevel) {
    return [intact];
  }
  return [
    intact,
    ...filterMap(
      (variant) => withVariant(candidate, variant),
      candidate.variants,
    ),
  ];
}

/**
 * The candidate with the measurements of a variant of its music, in the meter that the variant leaves it in, if any.
 */
function withVariant(
  candidate: Candidate,
  variant: Variant,
): Adapted | undefined {
  const timeSignature = member({ kind: "Augmented" }, variant.adaptations)
    ? Augmentation.timeSignature(candidate.timeSignature)
    : candidate.timeSignature;
  if (timeSignature === undefined) return undefined;
  const segment = candidate.segment;
  return {
    candidate: {
      ...candidate,
      segment: {
        ...segment,
        rightRange: variant.rightRange,
        leftRange: variant.leftRange,
        notesPerMeasure: variant.notesPerMeasure,
        longestLeap: variant.longestLeap,
      },
      patternIds: variant.patternIds,
      timeSignature,
      maxNotesRight: variant.maxNotesRight,
      maxNotesLeft: variant.maxNotesLeft,
      handPatternIds: variant.handPatternIds,
      rightHand: variant.rightHand,
      leftHand: variant.leftHand,
      busiestHalfNote: variant.busiestHalfNote,
    },
    adaptations: variant.adaptations,
  };
}

/**
 * Further ways of fitting the candidate to the level, each transposed into a key signature that the level adds and allows for the candidate's mode.
 * They give the level's new keys enough music, which few pieces are written in.
 * A key that the first way of fitting already uses is left out.
 */
export function inNewKeys(level: number, candidate: Candidate): Fitted[] {
  const first = toLevel(level, candidate);
  if (first === undefined) return [];
  const firstFifths = fifthsAfter(candidate, first);
  return filterMap(
    (fifths: number) =>
      firstFitting(
        level,
        () => [],
        (adapted) => movedToNewKey(level, fifths, adapted),
        readingsAt(level, candidate),
      ),
    unique(Level.newKeys(level).map(([fifths]) => fifths)).filter(
      (fifths) => fifths !== firstFifths,
    ),
  );
}

/**
 * The reading transposed into the key signature, if the level adds a key with it in the reading's mode.
 */
function movedToNewKey(
  level: number,
  fifths: number,
  adapted: Adapted,
): Adapted[] {
  const mode = readingMode(adapted);
  const isNewKey = ([newFifths, keyMode]: readonly [number, Mode]) =>
    newFifths === fifths && isOfMode(keyMode, mode);
  if (
    Level.newKeys(level).some(isNewKey) &&
    member(fifths, allowedFifths(level, mode))
  ) {
    return [transposeTo(adapted, fifths)];
  }
  return [];
}

/**
 * The first of the ways of reading the given readings that fits the level.
 * Each reading is tried as written and moved, then with each hand alone, as written and moved.
 * A hand alone is moved by its own mode, which may differ from that of the whole music.
 */
function firstFitting(
  level: number,
  asWritten: (adapted: Adapted) => readonly Adapted[],
  moved: (adapted: Adapted) => readonly Adapted[],
  readings: readonly Adapted[],
): Fitted | undefined {
  const found = readings
    .flatMap((reading) => [
      ...asWritten(reading),
      ...moved(reading),
      ...handVersions(level, asWritten, moved, reading),
    ])
    .find(
      (each) =>
        Level.fits(
          level,
          each.candidate.patternIds,
          Analysis.fit(asRead(each)),
        ) && isWithinGrade(level, asRead(each)),
    );
  return found === undefined
    ? undefined
    : {
        adaptations: found.adaptations,
        patternIds: found.candidate.patternIds,
      };
}

function handVersions(
  level: number,
  asWritten: (adapted: Adapted) => readonly Adapted[],
  moved: (adapted: Adapted) => readonly Adapted[],
  reading: Adapted,
): Adapted[] {
  const hands = oneHand(level, reading);
  return [...hands.flatMap(asWritten), ...hands.flatMap(moved)];
}

/**
 * Whether the music, judged as a piece, is no harder than the level.
 * A piece is easier to learn than to read at sight, so music whose grade as a piece is above the level is far beyond it for sight-reading.
 */
function isWithinGrade(level: number, candidate: Candidate): boolean {
  return PieceGradeTable.ofCandidate(candidate) <= level;
}

function fifthsAfter(candidate: Candidate, fitted: Fitted): number {
  let fifths = candidate.fifths;
  for (const adaptation of fitted.adaptations) {
    if (adaptation.kind === "Transposed") fifths = adaptation.targetFifths;
  }
  return fifths;
}

/**
 * The key signatures a level allows for music in the given mode:
 * those of the mode, or, when no key stands out in the notes, those allowed in both modes, since either reading may be the right one.
 */
function allowedFifths(level: number, mode: Mode | undefined): number[] {
  const keys = Level.bounds(level).keys;
  const isAllowed = (fifths: number, each: Mode) =>
    member([fifths, each], keys);
  const suits = (fifths: number) =>
    mode !== undefined
      ? isAllowed(fifths, mode)
      : isAllowed(fifths, "Major") && isAllowed(fifths, "Minor");
  return unique(keys.map(([fifths]) => fifths)).filter(suits);
}

/**
 * Whether music in the given mode, or in either when no key stands out in its notes, may be read in the mode.
 */
function isOfMode(mode: Mode, found: Mode | undefined): boolean {
  return found === undefined ? true : found === mode;
}

/**
 * The candidate as it is judged against a level and moved to other keys: with one hand only, in the mode of the hand's own key,
 * which can differ from the whole excerpt's. A hand without a key of its own is judged in the whole excerpt's mode.
 */
function asRead(adapted: Adapted): Candidate {
  const candidate = adapted.candidate;
  const handMode = filterMap(
    Pattern.keyOfPattern,
    candidate.patternIds,
  )[0]?.[1];
  if (adapted.adaptations.some(isOneHand) && handMode !== undefined) {
    return { ...candidate, key: Key.fromSignature(handMode, candidate.fifths) };
  }
  return candidate;
}

function readingMode(adapted: Adapted): Mode | undefined {
  return asRead(adapted).key?.mode;
}

function isOneHand(adaptation: Adaptation): boolean {
  return adaptation.kind === "OneHand";
}

/**
 * Transpositions into the key signatures the level allows for the reading, smallest move first, when its own is not allowed.
 */
function transpositions(level: number, adapted: Adapted): Adapted[] {
  const allowed = allowedFifths(level, readingMode(adapted));
  if (member(adapted.candidate.fifths, allowed)) return [];
  return sortBy(
    (target: number) =>
      Math.abs(semitonesBetween(adapted.candidate.fifths, target)),
    allowed,
  ).map((target) => transposeTo(adapted, target));
}

/**
 * The candidate moved into another key signature. Its pitch ranges move with it, and so do the leger lines of a hand in its usual clef, which are estimated again from the moved range.
 */
function transposeTo(adapted: Adapted, target: number): Adapted {
  const candidate = adapted.candidate;
  const semitones = semitonesBetween(candidate.fifths, target);
  const mode = readingMode(adapted);
  const segment = candidate.segment;
  const rightRange =
    segment.rightRange === undefined
      ? undefined
      : shiftRange(semitones, segment.rightRange);
  const leftRange =
    segment.leftRange === undefined
      ? undefined
      : shiftRange(semitones, segment.leftRange);
  const handPatternIds = candidate.handPatternIds;
  return {
    candidate: {
      ...candidate,
      fifths: target,
      patternIds: withKeyPattern(target, mode, candidate.patternIds),
      handPatternIds:
        handPatternIds === undefined
          ? undefined
          : {
              right: withKeyPattern(target, mode, handPatternIds.right),
              left: withKeyPattern(target, mode, handPatternIds.left),
            },
      segment: { ...segment, rightRange, leftRange },
      rightHand:
        candidate.rightHand === undefined
          ? undefined
          : withLegerLinesIn("RightHand", rightRange, candidate.rightHand),
      leftHand:
        candidate.leftHand === undefined
          ? undefined
          : withLegerLinesIn("LeftHand", leftRange, candidate.leftHand),
    },
    adaptations: withTransposition(
      { kind: "Transposed", semitones, targetFifths: target },
      adapted.adaptations,
    ),
  };
}

/**
 * The adaptations with a transposition added after those of the music but before the choice of hand, whichever came first.
 */
function withTransposition(
  transposition: Adaptation,
  adaptations: readonly Adaptation[],
): Adaptation[] {
  const [ofMusic, fromHand] = breakAt(isOneHand, adaptations);
  return [...ofMusic, transposition, ...fromHand];
}

function shiftRange(
  semitones: number,
  [low, high]: readonly [number, number],
): readonly [number, number] {
  return [low + semitones, high + semitones];
}

function withLegerLinesIn(
  hand: Hand,
  range: readonly [number, number] | undefined,
  measured: HandFit,
): HandFit {
  if (measured.isInUsualClef && range !== undefined) {
    const [low, high] = range;
    return {
      ...measured,
      legerLines: Math.max(
        DetectPitch.legerLinesInUsualClef(hand, low),
        DetectPitch.legerLinesInUsualClef(hand, high),
      ),
    };
  }
  return measured;
}

/**
 * Moving the key signature by one fifth moves the music by seven semitones; the move is folded into the nearest octave.
 */
function semitonesBetween(from: number, to: number): number {
  const upward = modBy(12, 7 * (to - from));
  return upward > 6 ? upward - 12 : upward;
}

/**
 * Replaces the key pattern among the ids with that of the key with the given signature, in the mode of the key pattern it replaces.
 * Ids without a key pattern, such as those of a hand whose own key is not in the catalog, take the given mode, if any.
 */
function withKeyPattern(
  fifths: number,
  mode: Mode | undefined,
  ids: readonly string[],
): string[] {
  const keyMode = [
    ...filterMap(Pattern.keyOfPattern, ids).map(([, keyOfId]) => keyOfId),
    ...(mode === undefined ? [] : [mode]),
  ][0];
  return [
    ...ids.filter((id) => Pattern.keyOfPattern(id) === undefined),
    ...filterMap(
      (each: Mode) => Pattern.keyPatternId([fifths, each]),
      keyMode === undefined ? [] : [keyMode],
    ),
  ];
}

/**
 * The highest level at which an excerpt may be read with one hand.
 */
const oneHandLevels = 2;

/**
 * At Level 2 and below an excerpt for both hands may be read with the hand that carries its melody alone, or with a left hand that plays a tune of its own,
 * so that a bass line or an accompanying figure is never read as a tune.
 * The hand's part keeps only the patterns and measurements found in it alone.
 */
function oneHand(level: number, adapted: Adapted): Adapted[] {
  const { rightHand, leftHand } = adapted.candidate;
  if (
    level <= oneHandLevels &&
    rightHand !== undefined &&
    leftHand !== undefined
  ) {
    return filterMap(
      (hand: Hand) => keepHand(hand, adapted),
      Melody.handsToReadAlone(rightHand, leftHand),
    );
  }
  return [];
}

function keepHand(hand: Hand, adapted: Adapted): Adapted | undefined {
  const candidate = adapted.candidate;
  const ids = candidate.handPatternIds;
  if (ids === undefined) return undefined;
  return {
    candidate: keepNotesOf(hand, {
      ...candidate,
      patternIds: idsOf(hand, ids),
    }),
    adaptations: [...adapted.adaptations, { kind: "OneHand", value: hand }],
  };
}

function withHandPace(hand: HandFit, segment: Segment): Segment {
  return {
    ...segment,
    longestLeap: hand.longestLeap,
    notesPerMeasure: hand.notesPerMeasure,
  };
}

function idsOf(hand: Hand, ids: HandPatternIds): readonly string[] {
  return hand === "RightHand" ? ids.right : ids.left;
}

/**
 * The candidate with only one hand's measurements. The segment's leap and notes per measure become the hand's, since a piece grade is worked out from them,
 * and so does the busiest stretch.
 */
function keepNotesOf(hand: Hand, candidate: Candidate): Candidate {
  const [kept, measured] =
    hand === "RightHand"
      ? ([
          { ...candidate, maxNotesLeft: 0, leftHand: undefined },
          candidate.rightHand,
        ] as const)
      : ([
          { ...candidate, maxNotesRight: 0, rightHand: undefined },
          candidate.leftHand,
        ] as const);
  return measured === undefined
    ? kept
    : {
        ...kept,
        segment: withHandPace(measured, candidate.segment),
        busiestHalfNote: measured.busiestHalfNote,
      };
}
