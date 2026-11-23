/** Names for times and spans of a passage, by measure and beat. Times are in whole notes from the start of the passage. */

export type Meter = Readonly<{
  firstMeasureNumber: number;
  measureLength: number;
  beatLength: number;
  /** The measures, in order, where they are not all `measureLength` long from the start, as when the passage begins with a pickup. */
  measures?: readonly MeasurePlace[];
}>;

/**
 * A measure's number, where it begins, and how long it is, in whole notes from the start of the passage,
 * with the name it is given where its number alone does not tell it from another measure of the score, as "24b" for a second ending.
 */
export type MeasurePlace = Readonly<{
  number: number;
  start: number;
  length: number;
  name?: string;
}>;

/** A measure of the score the passage leaves unplayed, such as a first ending, by its name and the time of the measure heard after it. */
export type UnplayedMeasure = Readonly<{ name: string; before: number }>;

/** A time as "Measure 3, beat 2". */
export function label(meter: Meter, time: number): string {
  return `Measure ${measureNameOf(meter, time)}, beat ${beatText(beatOf(meter, time))}`;
}

/** A time as "beat 2 of measure 3", for the middle of a sentence. */
export function beatOfMeasureLabel(meter: Meter, time: number): string {
  return `beat ${beatText(beatOf(meter, time))} of measure ${measureNameOf(meter, time)}`;
}

/** The number of the measure a time falls in. */
export function measureOf(meter: Meter, time: number): number {
  return measureAt(meter, time).number;
}

/** The name of the measure a time falls in: its number, or the name it is given, such as "24b". */
export function measureNameOf(meter: Meter, time: number): string {
  const listed = lastMeasureFrom(meter.measures ?? [], time);
  return listed?.name ?? String(measureOf(meter, time));
}

/** The time of a beat of a measure, counted from 1, in whole notes from the start of the passage. */
export function timeOf(meter: Meter, measure: number, beat: number): number {
  const listed = meter.measures?.find((each) => each.number === measure);
  const downbeat =
    listed === undefined
      ? (measure - meter.firstMeasureNumber) * meter.measureLength
      : downbeatOf(meter, listed);
  return downbeat + (beat - 1) * meter.beatLength;
}

/**
 * The measure a time falls in, by its number and the time its first beat falls on.
 * A first measure shorter than the others is a pickup, whose beats are counted back from the barline after it, so its first beat falls before the passage begins.
 */
function measureAt(
  meter: Meter,
  time: number,
): Readonly<{ number: number; downbeat: number }> {
  const listed = lastMeasureFrom(meter.measures ?? [], time);
  if (listed !== undefined)
    return { number: listed.number, downbeat: downbeatOf(meter, listed) };
  const count = Math.floor(time / meter.measureLength);
  return {
    number: meter.firstMeasureNumber + count,
    downbeat: count * meter.measureLength,
  };
}

/** The last of the measures, listed in order, that begins at or before the time. */
function lastMeasureFrom(
  measures: readonly MeasurePlace[],
  time: number,
): MeasurePlace | undefined {
  let low = 0;
  let high = measures.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((measures[middle]?.start ?? 0) <= time + TOLERANCE) low = middle + 1;
    else high = middle;
  }
  return measures[low - 1];
}

function downbeatOf(meter: Meter, measure: MeasurePlace): number {
  const isPickup =
    measure === meter.measures?.[0] &&
    measure.length < meter.measureLength - TOLERANCE;
  return isPickup
    ? measure.start + measure.length - meter.measureLength
    : measure.start;
}

/** A span as the measures it covers, or as the beats it covers when it is not made of whole measures. */
export function spanLabel(
  meter: Meter,
  span: Readonly<{ start: number; end: number }>,
): string {
  const firstMeasure = measureNameOf(meter, span.start);
  const lastMeasure = measureNameOf(meter, span.end - TOLERANCE);
  const startsOnBarline = isOnBarline(meter, span.start);
  const endsOnBarline = isOnBarline(meter, span.end);
  if (startsOnBarline && endsOnBarline)
    return firstMeasure === lastMeasure
      ? `Measure ${firstMeasure}`
      : `Measures ${firstMeasure}–${lastMeasure}`;
  if (firstMeasure === lastMeasure)
    return `Measure ${firstMeasure}, ${beatsText(meter, span)}`;
  const from = startsOnBarline
    ? `Measure ${firstMeasure}`
    : label(meter, span.start);
  const to = endsOnBarline
    ? `measure ${lastMeasure}`
    : `measure ${lastMeasure}, beat ${beatText(Math.floor(beatOf(meter, span.end - TOLERANCE)))}`;
  return `${from} to ${to}`;
}

/** The measures a span touches, in the short form used where room is tight: "m. 7" or "mm. 6–8". */
export function measuresLabel(
  meter: Meter,
  span: Readonly<{ start: number; end: number }>,
): string {
  const first = measureNameOf(meter, span.start);
  const last = measureNameOf(meter, span.end - TOLERANCE);
  return first === last ? `m. ${first}` : `mm. ${first}–${last}`;
}

/** Times are multiples of small note values, so anything closer than this is the same time. */
const TOLERANCE = 1 / 1024;

function beatsText(
  meter: Meter,
  span: Readonly<{ start: number; end: number }>,
): string {
  const first = beatOf(meter, span.start);
  const last = Math.floor(beatOf(meter, span.end - TOLERANCE));
  return last > Math.floor(first)
    ? `beats ${beatText(first)}–${beatText(last)}`
    : `beat ${beatText(first)}`;
}

/** The beat a time falls on, counted from 1, with a fraction for a time between beats. */
function beatOf(meter: Meter, time: number): number {
  return 1 + (time - measureAt(meter, time).downbeat) / meter.beatLength;
}

function isOnBarline(meter: Meter, time: number): boolean {
  return Math.abs(beatOf(meter, time) - 1) < TOLERANCE;
}

function beatText(beat: number): string {
  const whole = Math.floor(beat + TOLERANCE);
  const fraction = beat - whole;
  if (fraction < TOLERANCE) return String(whole);
  const written = FRACTIONS.find(
    ([value]) => Math.abs(fraction - value) < TOLERANCE,
  );
  return written === undefined
    ? beat.toFixed(2).replace(/0+$/, "")
    : `${whole}${written[1]}`;
}

/** The parts of a beat written as fractions: halves and quarters of a plain beat, and thirds of a dotted one. */
const FRACTIONS: readonly (readonly [number, string])[] = [
  [1 / 4, "¼"],
  [1 / 3, "⅓"],
  [1 / 2, "½"],
  [2 / 3, "⅔"],
  [3 / 4, "¾"],
];
