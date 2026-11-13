/** The measures of a score as written, before repeats are expanded into performance order. */
import { modBy } from "#core/basics.ts";
import * as D from "#core/decode.ts";
import type { KeySignature as KeySignatureType } from "#state/score/keySignature.ts";
import * as KeySignature from "#state/score/keySignature.ts";

/**
 * A measure as written. `index` is its position in the score, from 0, and `number` the number printed for it;
 * split measures and pickups can share or skip printed numbers, so positions are what identify a measure.
 * `start` and `length` are in whole notes, and `length` is the actual length, so a pickup is shorter than its time signature.
 * `ending` is the number of the first, second, or later ending the measure lies in, if any.
 */
export type Measure = Readonly<{
  index: number;
  number: number;
  start: number;
  length: number;
  timeSignature: TimeSignature;
  keySignature: KeySignatureType;
  barline: Barline;
  startsRepeat: boolean;
  endsRepeat: boolean;
  ending: number | undefined;
}>;

export type TimeSignature = Readonly<{
  beats: number;
  beatType: number;
}>;

/** Whether two time signatures are the same. It gives what `==` gives, but faster, which matters when excerpts are measured many times. */
export function isSameTimeSignature(
  a: TimeSignature,
  b: TimeSignature,
): boolean {
  return a.beats === b.beats && a.beatType === b.beatType;
}

/** How the barline closing a measure is drawn: a single line, a double bar, or the bar that ends a piece. */
export type Barline = "Single" | "Double" | "Final";

/** The length the time signature gives a measure, in whole notes. */
export function nominalLength(measure: Measure): number {
  return measure.timeSignature.beats / measure.timeSignature.beatType;
}

/** The length of a beat as a performer counts it, in whole notes. Compound meters such as 6/8 and 12/8 count dotted beats. */
export function beatLength(measure: Measure): number {
  const { beats, beatType } = measure.timeSignature;
  if (beats > 3 && modBy(3, beats) === 0) return 3 / beatType;
  return 1 / beatType;
}

/** Whether a measure is shorter than its time signature says, as a pickup or one part of a split measure is. */
export function isPickup(measure: Measure): boolean {
  return measure.length < nominalLength(measure) - 1.0e-6;
}

/** Reads the number of the ending a measure lies in, which is missing or null outside any ending. */
const endingDecoder = D.oneOf<number | undefined>([
  D.field("ending", D.nullable(D.int)),
  D.succeed(undefined),
]);

export const timeSignatureDecoder: D.Decoder<TimeSignature> =
  D.combine<TimeSignature>({
    beats: D.field("beats", D.int),
    beatType: D.field("beatType", D.int),
  });

const barlineDecoder: D.Decoder<Barline> = D.map((text: string): Barline => {
  switch (text) {
    case "double":
      return "Double";
    case "final":
      return "Final";
    default:
      return "Single";
  }
}, D.string);

const decoder: D.Decoder<Measure> = D.combine<Measure>({
  index: D.field("index", D.int),
  number: D.field("number", D.int),
  start: D.field("start", D.float),
  length: D.field("length", D.float),
  timeSignature: D.field("timeSignature", timeSignatureDecoder),
  keySignature: D.field("keySignature", KeySignature.decoder),
  barline: D.field("barline", barlineDecoder),
  startsRepeat: D.field("startsRepeat", D.bool),
  endsRepeat: D.field("endsRepeat", D.bool),
  ending: endingDecoder,
});

export const listDecoder: D.Decoder<readonly Measure[]> = D.list(decoder);
