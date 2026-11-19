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
  HandPart,
  HandParts,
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
      pitchClasses: variant.pitchClasses,
      timeSignature,
      maxNotesRight: variant.maxNotesRight,
      maxNotesLeft: variant.maxNotesLeft,
      handParts: variant.handParts,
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
          Analysis.fit(each.candidate),
        ) && isWithinGrade(level, each.candidate),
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

function readingMode(adapted: Adapted): Mode | undefined {
  return adapted.candidate.key?.mode;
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
 * The candidate moved into another key signature. Its pitch ranges and pitch classes move with it, and so do the leger lines of a hand in its usual clef, which are estimated again from the moved range.
 * It contains the key pattern of the key it is moved into only when its moved notes include one that the new signature alters.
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
  const pitchClasses = DetectPitch.transposedPitchClasses(
    semitones,
    candidate.pitchClasses,
  );
  const handParts = candidate.handParts;
  return {
    candidate: {
      ...candidate,
      fifths: target,
      key: mode === undefined ? undefined : Key.fromSignature(mode, target),
      pitchClasses,
      patternIds: withKeyPattern(
        keyPatternAfter(target, mode, pitchClasses),
        candidate.patternIds,
      ),
      handParts:
        handParts === undefined
          ? undefined
          : transposedHandParts(target, semitones, mode, handParts),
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
      {
        kind: "Transposed",
        semitones,
        targetFifths: target,
        mode: mode === "Minor" ? "Minor" : "Major",
      },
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
 * Each hand's part moved into another key signature, each in the mode of its own key, or in the given mode when it has none.
 */
function transposedHandParts(
  target: number,
  semitones: number,
  mode: Mode | undefined,
  parts: HandParts,
): HandParts {
  const moved = (part: HandPart): HandPart => {
    const pitchClasses = DetectPitch.transposedPitchClasses(
      semitones,
      part.pitchClasses,
    );
    return {
      patternIds: withKeyPattern(
        keyPatternAfter(target, part.mode ?? mode, pitchClasses),
        part.patternIds,
      ),
      mode: part.mode,
      pitchClasses,
    };
  };
  return { right: moved(parts.right), left: moved(parts.left) };
}

/**
 * The id of the key pattern that music in the given mode contains once moved into the given key signature, striking the given pitch classes, if any.
 */
function keyPatternAfter(
  fifths: number,
  mode: Mode | undefined,
  pitchClasses: number,
): string | undefined {
  if (mode === undefined || !Pattern.hasKeyNotes([fifths, mode], pitchClasses))
    return undefined;
  return Pattern.keyPatternId([fifths, mode]);
}

/** Replaces the key pattern among the ids with the given one, if any. */
function withKeyPattern(
  keyPatternId: string | undefined,
  ids: readonly string[],
): string[] {
  return [
    ...ids.filter((id) => Pattern.keyOfPattern(id) === undefined),
    ...(keyPatternId === undefined ? [] : [keyPatternId]),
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

/**
 * The reading with one hand only, judged and moved in the mode of the hand's own key, which can differ from the whole excerpt's.
 * A hand without a key of its own is judged in the whole excerpt's mode.
 */
function keepHand(hand: Hand, adapted: Adapted): Adapted | undefined {
  const candidate = adapted.candidate;
  const parts = candidate.handParts;
  if (parts === undefined) return undefined;
  const part = hand === "RightHand" ? parts.right : parts.left;
  return {
    candidate: keepNotesOf(hand, {
      ...candidate,
      key:
        part.mode === undefined
          ? candidate.key
          : Key.fromSignature(part.mode, candidate.fifths),
      patternIds: part.patternIds,
      pitchClasses: part.pitchClasses,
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
