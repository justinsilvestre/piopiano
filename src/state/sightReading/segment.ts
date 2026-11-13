/** A candidate excerpt for sight-reading, as `cutting.ts` finds it, with the measurements that segmentation records for it. */

import { modBy } from "#core/basics.ts";
import * as D from "#core/decode.ts";
import { equals } from "#core/equals.ts";
import type { Json } from "#core/json.ts";
import * as Hand from "#state/score/hand.ts";
import * as Key from "#state/score/key.ts";
import type { Measure } from "#state/score/measure.ts";
import type { Step } from "#state/score/step.ts";
import type { Frame } from "#state/sightReading/cutting.ts";
import * as Cutting from "#state/sightReading/cutting.ts";
import * as Measured from "#state/sightReading/measured.ts";
import * as MeasureParts from "#state/sightReading/measureParts.ts";
import * as HandFit from "#state/sightReading/part/handFit.ts";
import * as PhraseEdges from "#state/sightReading/phraseEdges.ts";

/**
 * A run of written measures, identified by their position in the score from 0, inclusive.
 * `hasPickup` says that the run begins with the piece's pickup measure, which does not count towards its length.
 * `rightRange` and `leftRange` are the lowest and highest MIDI numbers each hand plays,
 * `longestLeap` the largest move in semitones between consecutive notes in one hand,
 * and `notesPerMeasure` the number of notes struck per full measure.
 * These count notes tied in at the first step as struck, since an excerpt of the run starts with them.
 * `asWritten` gives the longest leap and the notes per measure of the music as the piece has it, with those notes held, for grading the piece.
 * `closure` runs from 0 to 1 and is higher the more self-contained the run sounds.
 * `crossesSection` tells that the run carries on past a double bar or repeat sign into another section,
 * which makes it no excerpt for an exercise, though it still helps to grade the piece.
 * `tiedIn` lists the hands whose first note is held over from the measure before, and `leadsOn` the hands whose part leads on into the music after the run,
 * so that an excerpt of the run would start or stop where a phrase does not.
 */
export type Segment = Readonly<{
  firstMeasure: number;
  lastMeasure: number;
  hasPickup: boolean;
  rightRange: readonly [number, number] | undefined;
  leftRange: readonly [number, number] | undefined;
  longestLeap: number;
  notesPerMeasure: number;
  asWritten: AsWritten;
  closure: number;
  crossesSection: boolean;
  tiedIn: readonly Hand.Hand[];
  leadsOn: readonly Hand.Hand[];
}>;

/** The measurements of a segment's music as the piece has it, with the notes tied in at its first step held. */
export type AsWritten = Readonly<{
  longestLeap: number;
  notesPerMeasure: number;
}>;

const hands = ["RightHand", "LeftHand"] satisfies Hand.Hand[];

/** Writes a segment, leaving out its measurements as written when they are the same as its others. */
export function encode(segment: Segment): Json {
  return {
    firstMeasure: segment.firstMeasure,
    lastMeasure: segment.lastMeasure,
    hasPickup: segment.hasPickup,
    rightRange: encodeRange(segment.rightRange),
    leftRange: encodeRange(segment.leftRange),
    longestLeap: segment.longestLeap,
    notesPerMeasure: segment.notesPerMeasure,
    closure: segment.closure,
    crossesSection: segment.crossesSection,
    tiedIn: segment.tiedIn.map(encodeHand),
    leadsOn: segment.leadsOn.map(encodeHand),
    ...encodeAsWritten(segment),
  };
}

function encodeAsWritten(segment: Segment): Record<string, Json> {
  if (
    equals(segment.asWritten, {
      longestLeap: segment.longestLeap,
      notesPerMeasure: segment.notesPerMeasure,
    })
  )
    return {};
  return {
    asWritten: {
      longestLeap: segment.asWritten.longestLeap,
      notesPerMeasure: segment.asWritten.notesPerMeasure,
    },
  };
}

function encodeHand(hand: Hand.Hand): Json {
  return hand === "RightHand" ? "right" : "left";
}

export function encodeRange(
  range: readonly [number, number] | undefined,
): Json {
  return range === undefined ? null : [range[0], range[1]];
}

export const rangeDecoder: D.Decoder<readonly [number, number] | undefined> =
  D.nullable(
    D.map(
      ({ low, high }: { low: number; high: number }) => [low, high] as const,
      D.combine({ low: D.index(0, D.int), high: D.index(1, D.int) }),
    ),
  );

/** Decodes a segment; one written without measurements as written takes its other measurements for them. */
export const decoder: D.Decoder<Segment> = D.map(
  ({
    segment,
    asWritten,
  }: {
    segment: Segment;
    asWritten: AsWritten | undefined;
  }) => ({
    ...segment,
    asWritten: asWritten ?? {
      longestLeap: segment.longestLeap,
      notesPerMeasure: segment.notesPerMeasure,
    },
  }),
  D.combine({
    segment: measurementsDecoder(),
    asWritten: D.maybe(
      D.field(
        "asWritten",
        D.combine<AsWritten>({
          longestLeap: D.field("longestLeap", D.int),
          notesPerMeasure: D.field("notesPerMeasure", D.float),
        }),
      ),
    ),
  }),
);

function measurementsDecoder(): D.Decoder<Segment> {
  return D.combine<Segment>({
    firstMeasure: D.field("firstMeasure", D.int),
    lastMeasure: D.field("lastMeasure", D.int),
    hasPickup: D.field("hasPickup", D.bool),
    rightRange: D.field("rightRange", rangeDecoder),
    leftRange: D.field("leftRange", rangeDecoder),
    longestLeap: D.field("longestLeap", D.int),
    notesPerMeasure: D.field("notesPerMeasure", D.float),
    asWritten: D.succeed({ longestLeap: 0, notesPerMeasure: 0 }),
    closure: D.field("closure", D.float),
    crossesSection: D.map(
      (crosses: boolean | undefined) => crosses ?? false,
      D.maybe(D.field("crossesSection", D.bool)),
    ),
    tiedIn: handsDecoder("tiedIn"),
    leadsOn: handsDecoder("leadsOn"),
  });
}

function handsDecoder(field: string): D.Decoder<readonly Hand.Hand[]> {
  return D.map(
    (found: readonly Hand.Hand[] | undefined) => found ?? [],
    D.maybe(D.field(field, D.list(Hand.decoder))),
  );
}

const tonicBonus = 0.4;

/** The candidate excerpts of a piece, each with one of the given lengths in measures, ordered by where they begin and then by length. */
export function candidates(
  lengths: readonly number[],
  measures: readonly Measure[],
  steps: readonly Step[],
): Segment[] {
  const cutting = Cutting.prepare(lengths, measures, steps);
  const frames = Cutting.starts(cutting).flatMap((start) =>
    Cutting.framesAt(cutting, start),
  );
  let measureParts = MeasureParts.init(Cutting.measureSteps(cutting));
  const found: Segment[] = [];
  for (const frame of frames) {
    const [music, next] = MeasureParts.measured(
      [],
      frame.first,
      frame.last,
      measureParts,
    );
    measureParts = next;
    if (music === undefined) continue;
    const [segment, after] = measureAsWritten(
      frame,
      next,
      measure(frame, next, Measured.key(music), music),
    );
    measureParts = after;
    found.push(segment);
  }
  return found;
}

/**
 * The segment of a frame, measured from its music as an excerpt of it plays it, with the key worked out from it, and the same measurements taken as written. The steps of the measures before and after it in the score
 * tell which hands are tied in from before it and which lead on past it.
 */
export function measure(
  frame: Frame,
  measureParts: MeasureParts.MeasureParts,
  key: Key.Key | undefined,
  measured: Measured.Measured,
): Segment {
  const opening = MeasureParts.stepsAt(frame.first, measureParts);
  const following = MeasureParts.stepsAt(frame.last + 1, measureParts);
  const tiedIn = hands.filter((hand) => PhraseEdges.opensTiedIn(hand, opening));
  return {
    firstMeasure: frame.first,
    lastMeasure: frame.last,
    hasPickup: frame.hasPickup,
    rightRange: measured.rightRange,
    leftRange: measured.leftRange,
    longestLeap: Measured.longestLeap(measured),
    notesPerMeasure: measured.struck / frame.fullMeasures,
    asWritten: asWrittenOf(frame, measured),
    closure: closureOf(key, measured, frame.strength),
    crossesSection: frame.crossesSection,
    tiedIn,
    leadsOn: hands.filter((hand) =>
      leadsOnFrom(key, measured, tiedIn.includes(hand), hand, following),
    ),
  };
}

/** Measures the segment's music again as the piece has it, when notes are tied in at its first step, for its measurements as written. */
export function measureAsWritten(
  frame: Frame,
  measureParts: MeasureParts.MeasureParts,
  segment: Segment,
): readonly [Segment, MeasureParts.MeasureParts] {
  const [written, next] = MeasureParts.measuredAsWritten(
    frame.first,
    frame.last,
    measureParts,
  );
  return written === undefined
    ? [segment, next]
    : [{ ...segment, asWritten: asWrittenOf(frame, written) }, next];
}

function asWrittenOf(frame: Frame, measured: Measured.Measured): AsWritten {
  return {
    longestLeap: Measured.longestLeap(measured),
    notesPerMeasure: measured.struck / frame.fullMeasures,
  };
}

function closureOf(
  key: Key.Key | undefined,
  measured: Measured.Measured,
  strength: number,
): number {
  return endsOnTonic(key, measured)
    ? Math.min(1, strength + tonicBonus)
    : strength;
}

/**
 * Whether the lowest note of the last chord in the lower hand is the tonic of the key worked out for the music.
 * The lower hand is the left hand, or the right hand when the left hand does not play.
 */
function endsOnTonic(
  key: Key.Key | undefined,
  measured: Measured.Measured,
): boolean {
  const lowerHand = measured.leftRange !== undefined ? "LeftHand" : "RightHand";
  const lastBass = Measured.handRun(lowerHand, measured).lastBass;
  return key !== undefined && lastBass !== undefined
    ? modBy(12, lastBass) === Key.pitchClassOf(key.tonic)
    : false;
}

/** Whether the hand's part leads on into the music that follows, given the steps of the measure after it, as `phraseEdges.leadsOn` tells. */
function leadsOnFrom(
  key: Key.Key | undefined,
  measured: Measured.Measured,
  isTiedIn: boolean,
  hand: Hand.Hand,
  following: readonly Step[],
): boolean {
  const run = Measured.handRun(hand, measured);
  const strikes = HandFit.lastStrikes(run);
  const last = strikes[0];
  const lastStep = Measured.lastStep(measured);
  if (last === undefined || lastStep === undefined) return false;
  return PhraseEdges.leadsOnWith(key, hand, {
    measure: PhraseEdges.spanOf(lastStep),
    last,
    before: strikes[1],
    setsOff: HandFit.setsOffAfterHeldNote(isTiedIn, run),
    marksDynamic: measured.lastMarksDynamic,
    next: PhraseEdges.firstStrikeOn(hand, following),
  });
}
