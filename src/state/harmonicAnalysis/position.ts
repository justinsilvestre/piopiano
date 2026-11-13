/** Names for times and spans of a piece, by measure and beat. Times are in whole notes from the start of the music. */

/** A written measure as the analysis needs it: where it lies in time, what number is printed for it, and how its beats are counted. */
export type TimedMeasure = Readonly<{
  number: number;
  /** Where the measure begins and how long it lasts, in whole notes. */
  start: number;
  length: number;
  beatLength: number;
  /**
   * How much of a full measure is counted before the measure's first note, in whole notes.
   * It is 0 except in a pickup, whose notes are counted as the last beats of a full measure.
   */
  countedFrom: number;
}>;

type Stretch = Readonly<{ start: number; end: number }>;

/** A time as "Measure 3, beat 2". */
export function label(measures: readonly TimedMeasure[], time: number): string {
  const measure = measureAt(measures, time);
  return `${nameOf(measure, "Sentence")}, beat ${beatText(beatOf(measure, time))}`;
}

/** The position, from 0, of the measure a time falls in. A time past the end falls in the last measure. */
export function measureIndexAt(
  measures: readonly TimedMeasure[],
  time: number,
): number {
  return lastStartingBy(measures, time + TOLERANCE);
}

/** The position, from 0, of the measure in which a stretch ending at the given time ends: the one before a barline it ends on. */
export function measureIndexEndingAt(
  measures: readonly TimedMeasure[],
  time: number,
): number {
  return lastStartingBy(measures, time - TOLERANCE);
}

/** The position of the last measure that starts at or before a time, or of the first measure if none does. */
function lastStartingBy(
  measures: readonly TimedMeasure[],
  time: number,
): number {
  let low = 0;
  let high = measures.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if ((measures[middle]?.start ?? 0) <= time) low = middle;
    else high = middle - 1;
  }
  return low;
}

/** A span as the measures it covers, or as the beats it covers when it is not made of whole measures. */
export function spanLabel(
  measures: readonly TimedMeasure[],
  span: Stretch,
): string {
  const first = measureAt(measures, span.start);
  const last = measureEndingAt(measures, span.end);
  const startsOnBarline = Math.abs(span.start - first.start) < TOLERANCE;
  const endsOnBarline = Math.abs(span.end - endOf(last)) < TOLERANCE;
  if (startsOnBarline && endsOnBarline)
    return first === last
      ? nameOf(first, "Sentence")
      : rangeName(first, last, "Sentence");
  if (first === last)
    return `${nameOf(first, "Sentence")}, ${beatsText(first, span)}`;
  const from = startsOnBarline
    ? nameOf(first, "Sentence")
    : label(measures, span.start);
  const lastBeat = Math.floor(beatOf(last, span.end - TOLERANCE));
  const to = endsOnBarline
    ? nameOf(last, "Inline")
    : `${nameOf(last, "Inline")}, beat ${beatText(lastBeat)}`;
  return `${from} to ${to}`;
}

/** The measures a span touches, in the short form used where room is tight: "m. 7" or "mm. 6–8". */
export function measuresLabel(
  measures: readonly TimedMeasure[],
  span: Stretch,
): string {
  const first = measureAt(measures, span.start);
  const last = measureEndingAt(measures, span.end);
  if (first === last) return isPickup(first) ? "pickup" : `m. ${first.number}`;
  return isPickup(first)
    ? `pickup–m. ${last.number}`
    : `mm. ${first.number}–${last.number}`;
}

/** Times are multiples of small note values, so anything closer than this is the same time. */
export const TOLERANCE = 1 / 1024;

const emptyMeasure: TimedMeasure = {
  number: 1,
  start: 0,
  length: 1,
  beatLength: 0.25,
  countedFrom: 0,
};

function measureAt(
  measures: readonly TimedMeasure[],
  time: number,
): TimedMeasure {
  return measures[measureIndexAt(measures, time)] ?? emptyMeasure;
}

function measureEndingAt(
  measures: readonly TimedMeasure[],
  time: number,
): TimedMeasure {
  return measures[measureIndexEndingAt(measures, time)] ?? emptyMeasure;
}

function endOf(measure: TimedMeasure): number {
  return measure.start + measure.length;
}

/** A pickup before the first full measure has the number 0, which no score prints. */
function isPickup(measure: TimedMeasure): boolean {
  return measure.number === 0;
}

function nameOf(measure: TimedMeasure, place: "Sentence" | "Inline"): string {
  if (isPickup(measure))
    return place === "Sentence" ? "The pickup" : "the pickup";
  return `${place === "Sentence" ? "Measure" : "measure"} ${measure.number}`;
}

function rangeName(
  first: TimedMeasure,
  last: TimedMeasure,
  place: "Sentence" | "Inline",
): string {
  return isPickup(first)
    ? `${nameOf(first, place)} to measure ${last.number}`
    : `${place === "Sentence" ? "Measures" : "measures"} ${first.number}–${last.number}`;
}

function beatsText(measure: TimedMeasure, span: Stretch): string {
  const first = beatOf(measure, span.start);
  const last = Math.floor(beatOf(measure, span.end - TOLERANCE));
  return last > Math.floor(first)
    ? `beats ${beatText(first)}–${beatText(last)}`
    : `beat ${beatText(first)}`;
}

/** The beat a time falls on, counted from 1, with a fraction for a time between beats. */
function beatOf(measure: TimedMeasure, time: number): number {
  const intoMeasure = Math.max(0, time - measure.start) + measure.countedFrom;
  return 1 + intoMeasure / measure.beatLength;
}

function beatText(beat: number): string {
  const whole = Math.floor(beat + TOLERANCE);
  const fraction = beat - whole;
  if (fraction < TOLERANCE) return String(whole);
  return Math.abs(fraction - 0.5) < TOLERANCE
    ? `${whole}½`
    : beat.toFixed(2).replace(/0+$/, "");
}
