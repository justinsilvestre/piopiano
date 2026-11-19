/**
 * What is known about a piece for sight-reading: its candidate excerpts, the patterns each contains, and the measurements a level is checked against.
 * It is computed in the background and kept as a cache, so it can always be recomputed.
 */
import { z } from "zod";
import type { Json } from "#core/json.ts";
import { filterMap, member, sum } from "#core/list.ts";
import { float, missingAsUndefined, nullable } from "#core/schema.ts";
import type { Key } from "#state/score/key.ts";
import * as KeyModule from "#state/score/key.ts";
import * as KeySignature from "#state/score/keySignature.ts";
import type { TimeSignature } from "#state/score/measure.ts";
import * as Measure from "#state/score/measure.ts";
import type { Step } from "#state/score/step.ts";
import * as AdaptationCode from "#state/sightReading/adaptationCode.ts";
import type { Frame } from "#state/sightReading/cutting.ts";
import * as Cutting from "#state/sightReading/cutting.ts";
import type { Adaptation } from "#state/sightReading/exercise.ts";
import * as HandMeasurement from "#state/sightReading/handMeasurement.ts";
import type { HandFit } from "#state/sightReading/level.ts";
import * as Level from "#state/sightReading/level.ts";
import * as Measured from "#state/sightReading/measured.ts";
import * as MeasureParts from "#state/sightReading/measureParts.ts";
import * as Segment from "#state/sightReading/segment.ts";
import * as Variants from "#state/sightReading/variants.ts";

export type Analysis = Readonly<{
  pieceId: string;
  analyserVersion: number;
  candidates: readonly Candidate[];
}>;

/**
 * A candidate excerpt. `timeSignature`, `fifths` (the key signature as sharps or flats), and `tempoBpm` are those at its first step.
 * `key` is the key worked out from its notes, if one stands out,
 * and `maxNotesRight` and `maxNotesLeft` the most notes each hand holds down at once, counting notes still sounding from earlier steps.
 * `rightHand` and `leftHand` measure each hand's part, and are nothing for a hand that does not play.
 * `pitchClasses` are the pitch classes both hands strike, as a bit set with bit 0 for C, which tell whether the excerpt contains a key's pattern once transposed.
 * `handParts` describe each hand's part alone, worked out only for candidates
 * that both hands play and that are short enough to be read with one hand at Level 2 and below.
 * `busiestHalfNote` is the most times both hands strike within any half note's length, each hand's strike counting once,
 * and `fingerprint` identifies its music whatever its key, so that a passage the piece repeats is offered once.
 * `longestIrregularTuplet` is the most notes in one tuplet whose notes do not divide evenly among the beats it spans, or 0 when it has none.
 * `variants` measure the music again as the adaptations that change its notes or rhythm would leave it, in the order they are preferred.
 */
export type Candidate = Readonly<{
  segment: Segment.Segment;
  patternIds: readonly string[];
  timeSignature: TimeSignature;
  fifths: number;
  key: Key | undefined;
  maxNotesRight: number;
  maxNotesLeft: number;
  tempoBpm: number;
  pitchClasses: number;
  handParts: HandParts | undefined;
  rightHand: HandFit | undefined;
  leftHand: HandFit | undefined;
  busiestHalfNote: number;
  fingerprint: number;
  longestIrregularTuplet: number;
  variants: readonly Variant[];
}>;

/** The candidate's music measured again as some adaptations that change its notes or rhythm would leave it. */
export type Variant = Variants.Variant;

export const noVariants: readonly Variant[] = [];

/** The variant that measures the music as the given adaptations leave it, or nothing when they change neither its notes nor its rhythm. */
export function variantFor(
  adaptations: readonly Adaptation[],
  candidate: Candidate,
): Variant | undefined {
  const reworkings = adaptations.filter(isReworking);
  const isSameSet = (variant: Variant) =>
    variant.adaptations.length === reworkings.length &&
    variant.adaptations.every((each) => member(each, reworkings));
  return candidate.variants.find(isSameSet);
}

function isReworking(adaptation: Adaptation): boolean {
  return adaptation.kind !== "Transposed" && adaptation.kind !== "OneHand";
}

export type HandParts = Measured.HandParts;

export type HandPart = Measured.HandPart;

/**
 * Increase this whenever segmentation, pattern detection, the candidate's measurements, or their stored form change, so that analyses are redone.
 * What is worked out from the candidates has a version of its own, in `pieceIndex.ts`.
 */
export const version = 21;

/** Every excerpt length, in measures, that any level allows. */
const lengths = [4, 6, 8, 12, 16, 20, 24, 32];

export function isCurrent(analysis: Analysis): boolean {
  return analysis.analyserVersion === version;
}

/** Analyses a piece. */
export function analyse(
  pieceId: string,
  measures: readonly Measure.Measure[],
  steps: readonly Step[],
): Analysis {
  return finish(begin(pieceId, measures, steps));
}

function finish(given: Analysing): Analysis {
  let analysing = given;
  for (;;) {
    const progress = continue_(analysing);
    if (progress.kind === "Finished") return finished(progress);
    analysing = unfinished(progress);
  }
}

/**
 * The analysis of a piece under way, which can be carried out a little at a time so that a long piece does not hold up everything else.
 * `starts` are the measures at which candidates begin, of which the first `nextStart` have been described already,
 * and `described` are the candidates so far, in order.
 */
export type Analysing = Readonly<{
  pieceId: string;
  cutting: Cutting.Cutting;
  starts: readonly number[];
  nextStart: number;
  measureParts: MeasureParts.MeasureParts;
  described: readonly Candidate[];
}>;

/**
 * Where an analysis stands: an analysis under way is its fields beside the kind `Unfinished`,
 * and a complete analysis is its fields beside the kind `Finished`.
 */
export type Progress =
  | (Readonly<{ kind: "Unfinished" }> & Analysing)
  | (Readonly<{ kind: "Finished" }> & Analysis);

/** The analysis under way that an unfinished progress holds. */
export function unfinished(
  progress: Readonly<{ kind: "Unfinished" }> & Analysing,
): Analysing {
  const { kind: _kind, ...analysing } = progress;
  return analysing;
}

/** The analysis that a finished progress holds. */
export function finished(
  progress: Readonly<{ kind: "Finished" }> & Analysis,
): Analysis {
  const { kind: _kind, ...analysis } = progress;
  return analysis;
}

export function begin(
  pieceId: string,
  measures: readonly Measure.Measure[],
  steps: readonly Step[],
): Analysing {
  const cutting = Cutting.prepare(lengths, measures, steps);
  return {
    pieceId,
    cutting,
    starts: Cutting.starts(cutting),
    nextStart: 0,
    measureParts: MeasureParts.init(Cutting.measureSteps(cutting)),
    described: [],
  };
}

export function pieceIdOf(analysing: Analysing): string {
  return analysing.pieceId;
}

/** Takes the analysis a step further, describing the candidates that begin at a few more measures. */
export function continue_(analysing: Analysing): Progress {
  return continueFor(workPerTurn, analysing);
}

/**
 * How much work `continue_` does before it stops, counted as notes measured, plus a fixed amount for each candidate and each of its variants.
 * At this amount, a turn takes a few tens of milliseconds for the longest built-in pieces.
 */
const workPerTurn = 2000;

const workPerCandidate = 10;

function continueFor(work: number, given: Analysing): Progress {
  const described = [...given.described];
  let remaining = work;
  let measureParts = given.measureParts;
  let nextStart = given.nextStart;
  for (;;) {
    const start = given.starts[nextStart];
    if (start === undefined)
      return {
        kind: "Finished",
        pieceId: given.pieceId,
        analyserVersion: version,
        candidates: described,
      };
    if (remaining <= 0)
      return {
        kind: "Unfinished",
        ...given,
        nextStart,
        measureParts,
        described,
      };
    const frames = Cutting.framesAt(given.cutting, start);
    const forgotten = MeasureParts.forgetBefore(
      Math.min(start, ...frames.map((frame) => frame.first)),
      measureParts,
    );
    const after = frames.reduce(
      (parts, frame) => describeInto(frame, described, parts),
      forgotten,
    );
    const newest = described.slice(
      Math.max(0, described.length - frames.length),
    );
    remaining -=
      MeasureParts.notesMeasured(after) -
      MeasureParts.notesMeasured(measureParts) +
      workPerCandidate * sum(newest.map((each) => each.variants.length + 1));
    measureParts = after;
    nextStart++;
  }
}

/** Describes the candidate of a frame, adding it to the candidates described so far. */
function describeInto(
  frame: Frame,
  described: Candidate[],
  measureParts: MeasureParts.MeasureParts,
): MeasureParts.MeasureParts {
  const [measured, next] = MeasureParts.measured(
    [],
    frame.first,
    frame.last,
    measureParts,
  );
  if (measured === undefined) return next;
  const [candidate, after] = describeCandidate(frame, measured, next);
  described.push(candidate);
  return after;
}

/** The measurements of a candidate that a level's bounds are checked against. A pickup measure does not count towards the length. */
export function fit(candidate: Candidate): Level.Fit {
  return {
    measures:
      candidate.segment.lastMeasure -
      candidate.segment.firstMeasure +
      1 -
      pickupMeasures(candidate.segment),
    timeSignature: candidate.timeSignature,
    fifths: candidate.fifths,
    mode: candidate.key?.mode,
    maxNotesPerHand: Math.max(candidate.maxNotesRight, candidate.maxNotesLeft),
    tempoBpm: candidate.tempoBpm,
    hands: filterMap((hand) => hand, [candidate.rightHand, candidate.leftHand]),
    ranges: filterMap(
      (range) => range,
      [
        candidate.rightHand === undefined
          ? undefined
          : candidate.segment.rightRange,
        candidate.leftHand === undefined
          ? undefined
          : candidate.segment.leftRange,
      ],
    ),
    busiestHalfNote: candidate.busiestHalfNote,
    closure: candidate.segment.closure,
  };
}

function pickupMeasures(segment: Segment.Segment): number {
  return segment.hasPickup ? 1 : 0;
}

/** Describes a candidate from its music as written, and then its variants. */
function describeCandidate(
  frame: Frame,
  measured: Measured.Measured,
  given: MeasureParts.MeasureParts,
): readonly [Candidate, MeasureParts.MeasureParts] {
  const key = Measured.key(measured);
  const [segment, measureParts] = Segment.measureAsWritten(
    frame,
    given,
    Segment.measure(frame, given, key, measured),
  );
  const first = measured.opening[0];
  const candidate: Candidate = {
    segment,
    patternIds: Measured.patternIds(key, measured),
    timeSignature: first?.timeSignature ?? { beats: 4, beatType: 4 },
    fifths: first?.keySignature.fifths ?? 0,
    key,
    maxNotesRight: Measured.mostHeld("RightHand", measured),
    maxNotesLeft: Measured.mostHeld("LeftHand", measured),
    tempoBpm: first === undefined ? 0 : Math.round(first.bpm),
    pitchClasses: Measured.pitchClasses(measured),
    handParts: undefined,
    rightHand: Measured.handFit(segment, key, "RightHand", measured),
    leftHand: Measured.handFit(segment, key, "LeftHand", measured),
    busiestHalfNote: Measured.busiestHalfNote(measured),
    fingerprint: Measured.fingerprint(measured),
    longestIrregularTuplet: Measured.longestIrregularTuplet(measured),
    variants: noVariants,
  };
  const [variants, next] = Variants.variantsOf(
    {
      fit: fit(candidate),
      segment,
      key,
      maxNotesRight: candidate.maxNotesRight,
      measured,
    },
    measureParts,
  );
  return [
    {
      ...candidate,
      handParts: Level.fitsShape(oneHandLevel, fit(candidate))
        ? Measured.handParts(measured)
        : undefined,
      variants,
    },
    next,
  ];
}

/** The highest level at which an excerpt may be read with one hand. */
const oneHandLevel = 2;

export function encode(analysis: Analysis): Json {
  return {
    pieceId: analysis.pieceId,
    analyserVersion: analysis.analyserVersion,
    candidates: analysis.candidates.map(encodeCandidate),
  };
}

function encodeCandidate(candidate: Candidate): Json {
  return {
    segment: Segment.encode(candidate.segment),
    patternIds: [...candidate.patternIds],
    timeSignature: {
      beats: candidate.timeSignature.beats,
      beatType: candidate.timeSignature.beatType,
    },
    fifths: candidate.fifths,
    key:
      candidate.key === undefined
        ? null
        : KeyModule.encodeChosen({ kind: "ChoseKey", ...candidate.key }),
    maxNotesRight: candidate.maxNotesRight,
    maxNotesLeft: candidate.maxNotesLeft,
    tempoBpm: candidate.tempoBpm,
    pitchClasses: candidate.pitchClasses,
    handParts:
      candidate.handParts === undefined
        ? null
        : encodeHandParts(candidate.handParts),
    rightHand: encodeHand(candidate.rightHand),
    leftHand: encodeHand(candidate.leftHand),
    busiestHalfNote: candidate.busiestHalfNote,
    fingerprint: candidate.fingerprint,
    longestIrregularTuplet: candidate.longestIrregularTuplet,
    variants: candidate.variants.map(encodeVariant),
  };
}

function encodeVariant(variant: Variant): Json {
  return {
    adaptations: AdaptationCode.fromAdaptations(variant.adaptations),
    patternIds: [...variant.patternIds],
    pitchClasses: variant.pitchClasses,
    handParts:
      variant.handParts === undefined
        ? null
        : encodeHandParts(variant.handParts),
    maxNotesRight: variant.maxNotesRight,
    maxNotesLeft: variant.maxNotesLeft,
    rightHand: encodeHand(variant.rightHand),
    leftHand: encodeHand(variant.leftHand),
    rightRange: Segment.encodeRange(variant.rightRange),
    leftRange: Segment.encodeRange(variant.leftRange),
    busiestHalfNote: variant.busiestHalfNote,
    notesPerMeasure: variant.notesPerMeasure,
    longestLeap: variant.longestLeap,
  };
}

function encodeHand(hand: HandFit | undefined): Json {
  return hand === undefined ? null : HandMeasurement.encode(hand);
}

function encodeHandParts(parts: HandParts): Json {
  return {
    right: encodeHandPart(parts.right),
    left: encodeHandPart(parts.left),
  };
}

function encodeHandPart(part: HandPart): Json {
  return {
    patternIds: [...part.patternIds],
    mode: part.mode === undefined ? null : KeySignature.modeToString(part.mode),
    pitchClasses: part.pitchClasses,
  };
}

/** Candidates stored by earlier versions lack some measurements. They decode with defaults, and their analysis is redone because its version is not current. */
function candidateSchema() {
  return z.object({
    segment: Segment.schema,
    patternIds: z.array(z.string()),
    timeSignature: Measure.timeSignatureSchema.default({
      beats: 4,
      beatType: 4,
    }),
    fifths: z.int().default(0),
    key: missingAsUndefined(keySchema),
    maxNotesRight: z.int().default(0),
    maxNotesLeft: z.int().default(0),
    tempoBpm: z.int().default(0),
    pitchClasses: z.int().default(0),
    handParts: missingAsUndefined(nullable(handPartsSchema)),
    rightHand: missingAsUndefined(nullable(HandMeasurement.schema)),
    leftHand: missingAsUndefined(nullable(HandMeasurement.schema)),
    busiestHalfNote: z.int().default(0),
    fingerprint: z.int().default(0),
    longestIrregularTuplet: z.int().default(0),
    variants: (z.array(variantSchema()) as z.ZodType<readonly Variant[]>).catch(
      noVariants,
    ),
  }) satisfies z.ZodType<Candidate>;
}

function variantSchema() {
  return z.object({
    adaptations: z.int().transform(AdaptationCode.toAdaptations),
    patternIds: z.array(z.string()),
    pitchClasses: z.int(),
    handParts: nullable(handPartsSchema),
    maxNotesRight: z.int(),
    maxNotesLeft: z.int(),
    rightHand: nullable(HandMeasurement.schema),
    leftHand: nullable(HandMeasurement.schema),
    rightRange: Segment.rangeSchema,
    leftRange: Segment.rangeSchema,
    busiestHalfNote: z.int(),
    notesPerMeasure: float,
    longestLeap: z.int(),
  }) satisfies z.ZodType<Variant>;
}

const handPartSchema = z.object({
  patternIds: z.array(z.string()),
  mode: nullable(KeySignature.modeSchema),
  pitchClasses: z.int(),
}) satisfies z.ZodType<HandPart>;

const handPartsSchema = z.object({
  right: handPartSchema,
  left: handPartSchema,
}) satisfies z.ZodType<HandParts>;

const keySchema = nullable(KeyModule.chosenSchema).transform((chosen) => {
  if (chosen === undefined || chosen.kind !== "ChoseKey") return undefined;
  const { kind: _kind, ...key } = chosen;
  return key;
});

export const schema = z.object({
  pieceId: z.string(),
  analyserVersion: z.int(),
  candidates: z.array(candidateSchema()),
}) satisfies z.ZodType<Analysis>;
