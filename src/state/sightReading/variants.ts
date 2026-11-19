/** The candidate's music measured again as the adaptations that change its notes or rhythm would leave it, for candidates that they could bring down to one of the first levels. */
import { range } from "#core/basics.ts";
import type { Key } from "#state/score/key.ts";
import * as Augmentation from "#state/sightReading/augmentation.ts";
import type { Adaptation } from "#state/sightReading/exercise.ts";
import * as Level from "#state/sightReading/level.ts";
import * as Measured from "#state/sightReading/measured.ts";
import * as MeasureParts from "#state/sightReading/measureParts.ts";
import * as OctaveShift from "#state/sightReading/octaveShift.ts";
import * as Reworking from "#state/sightReading/reworking.ts";
import type { Segment } from "#state/sightReading/segment.ts";

/**
 * The music measured as some adaptations leave it. `adaptations` are those adaptations, and the other fields mean what a candidate's fields of the same names mean,
 * or, for `rightRange`, `leftRange`, `notesPerMeasure`, and `longestLeap`, what its segment's do.
 */
export type Variant = Readonly<{
  adaptations: readonly Adaptation[];
  patternIds: readonly string[];
  pitchClasses: number;
  handParts: Measured.HandParts | undefined;
  maxNotesRight: number;
  maxNotesLeft: number;
  rightHand: Level.HandFit | undefined;
  leftHand: Level.HandFit | undefined;
  rightRange: readonly [number, number] | undefined;
  leftRange: readonly [number, number] | undefined;
  busiestHalfNote: number;
  notesPerMeasure: number;
  longestLeap: number;
}>;

/**
 * What working out a candidate's variants needs: its fit to a level as written, its segment and key, the most notes its right hand holds together,
 * and its music as written.
 */
export type Written = Readonly<{
  fit: Level.Fit;
  segment: Segment;
  key: Key | undefined;
  maxNotesRight: number;
  measured: Measured.Measured;
}>;

type Found = readonly [readonly Variant[], MeasureParts.MeasureParts];

/** The highest level at which an excerpt may be read with one hand. */
const oneHandLevel = 2;

/** The highest level that variants are worked out for. */
const variantLevel = 3;

/**
 * The variants of a candidate's music, the plainest first. Augmentation is tried only in a meter that it rewrites,
 * and the top voice only when the right hand plays more than one note at once.
 * Each of these, and the music as written, is then tried with lighter changes added where it needs them.
 */
export function variantsOf(
  written: Written,
  measureParts: MeasureParts.MeasureParts,
): readonly [Variant[], MeasureParts.MeasureParts] {
  const fit = written.fit;
  const time = Augmentation.timeSignature(fit.timeSignature);
  const augmentedShape =
    time === undefined ? undefined : { ...fit, timeSignature: time };
  const augmentedFitsUpTo = (level: number) =>
    augmentedShape === undefined ? false : fitsShapeUpTo(level, augmentedShape);
  const topVoice = written.maxNotesRight > 1;
  const bases = (isAdded: boolean, added: readonly Adaptation[]) =>
    isAdded
      ? [
          added,
          ...(topVoice ? [[...added, { kind: "TopVoiceOnly" } as const]] : []),
        ]
      : [];
  const afterPlain = measureAll(
    written,
    fitsShapeUpTo(oneHandLevel, fit),
    bases(fitsShapeUpTo(variantLevel, fit), []),
    [[], measureParts],
  );
  const [found, next] = measureAll(
    written,
    augmentedFitsUpTo(oneHandLevel),
    bases(augmentedFitsUpTo(variantLevel), [{ kind: "Augmented" }]),
    afterPlain,
  );
  return [[...found].reverse(), next];
}

function fitsShapeUpTo(level: number, shape: Level.Fit): boolean {
  return range(Level.first, level).some((each) => Level.fitsShape(each, shape));
}

/**
 * Measures each of the reworkings, other than the music as written, and then each with the lighter changes its music needs, adding them to the variants found, latest first.
 * A reworking that cannot be made to every measure is left out with its lighter changes.
 */
function measureAll(
  written: Written,
  isShortEnough: boolean,
  reworkings: readonly (readonly Adaptation[])[],
  found: Found,
): Found {
  let state = found;
  for (const reworking of reworkings)
    state = measureReworking(written, isShortEnough, reworking, state);
  return state;
}

function measureReworking(
  written: Written,
  isShortEnough: boolean,
  adaptations: readonly Adaptation[],
  [found, measureParts]: Found,
): Found {
  const [measured, next] = measuredAs(adaptations, written, measureParts);
  if (measured === undefined) return [found, next];
  const lighter = Reworking.lightenings(
    measured.removals,
    OctaveShift.choose(measured.placement),
  ).map((added) => [...adaptations, ...added]);
  const withBase =
    adaptations.length === 0
      ? found
      : [variantOf(written, isShortEnough, adaptations, measured), ...found];
  let state: Found = [withBase, next];
  for (const added of lighter)
    state = measureLighter(written, isShortEnough, added, state);
  return state;
}

function measureLighter(
  written: Written,
  isShortEnough: boolean,
  adaptations: readonly Adaptation[],
  [found, measureParts]: Found,
): Found {
  const [measured, next] = measuredAs(adaptations, written, measureParts);
  return measured === undefined
    ? [found, next]
    : [
        [variantOf(written, isShortEnough, adaptations, measured), ...found],
        next,
      ];
}

function measuredAs(
  adaptations: readonly Adaptation[],
  written: Written,
  measureParts: MeasureParts.MeasureParts,
): readonly [Measured.Measured | undefined, MeasureParts.MeasureParts] {
  return adaptations.length === 0
    ? [written.measured, measureParts]
    : MeasureParts.measured(
        adaptations,
        written.segment.firstMeasure,
        written.segment.lastMeasure,
        measureParts,
      );
}

function variantOf(
  written: Written,
  isShortEnough: boolean,
  adaptations: readonly Adaptation[],
  measured: Measured.Measured,
): Variant {
  const segment = written.segment;
  const adapted = {
    ...segment,
    rightRange: measured.rightRange,
    leftRange: measured.leftRange,
    notesPerMeasure:
      (segment.notesPerMeasure * measured.struck) /
      Math.max(1, written.measured.struck),
    longestLeap: Measured.longestLeap(measured),
  };
  return {
    adaptations,
    patternIds: Measured.patternIds(Measured.key(measured), measured),
    pitchClasses: Measured.pitchClasses(measured),
    handParts: isShortEnough ? Measured.handParts(measured) : undefined,
    maxNotesRight: Measured.mostHeld("RightHand", measured),
    maxNotesLeft: Measured.mostHeld("LeftHand", measured),
    rightHand: Measured.handFit(adapted, written.key, "RightHand", measured),
    leftHand: Measured.handFit(adapted, written.key, "LeftHand", measured),
    rightRange: adapted.rightRange,
    leftRange: adapted.leftRange,
    busiestHalfNote: Measured.busiestHalfNote(measured),
    notesPerMeasure: adapted.notesPerMeasure,
    longestLeap: adapted.longestLeap,
  };
}
