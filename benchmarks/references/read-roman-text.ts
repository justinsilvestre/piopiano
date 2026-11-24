/**
 * Reads an expert's Roman-numeral analysis in RomanText, the format of the When-in-Rome corpus:
 * measure lines such as "m3 b1 c: V7 b2 V7/iv", key changes, and measures copied from earlier ones such as "m9-12 = m5-8".
 * Variant readings ("m5var1"), notes, pedal points, repeat signs, and other metadata are left aside.
 * Of the first and second endings of a repeat, written "m12a" and "m12b", the first is read unless the last is asked for.
 */
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";
import { chordOfNumeral, type ExpertChord } from "./chord-of-numeral.ts";

/** One label: the measure number, the beat from 1, the key in effect, the numeral as written, and the chord it names, if it can be read. */
export type ExpertLabel = Readonly<{
  measure: number;
  beat: number;
  key: Key;
  numeral: string;
  chord: ExpertChord | undefined;
}>;

/** A time signature, from the measure it begins at: the measure's length and the beat's length, in whole notes. */
export type Meter = Readonly<{
  fromMeasure: number;
  measureLength: number;
  beatLength: number;
}>;

/**
 * The labels in order, the time signatures in order of the measures they begin at,
 * and the length of the first time signature's beat in whole notes.
 */
export type RomanText = Readonly<{
  beatLength: number;
  meters: readonly Meter[];
  labels: readonly ExpertLabel[];
}>;

const COPY = /^m(\d+)(?:-(\d+))?\s*=\s*m?\s*(\d+)(?:-(\d+))?\s*$/;
const MEASURE = /^m(\d+)([ab]?)\s+(.*)$/;
const BEAT = /^b(\d+(?:\.\d+)?)(?:\.\d+)?$/;
const TIME_SIGNATURE = /^Time signature:\s*(fast\s+|slow\s+)?(\d+)\/(\d+)/i;
const KEY = /^([A-Ga-g])([#b]*):$/;
const REPEAT_SIGNS = ["||:", ":||", "||", "|"];
const C_MAJOR: Key = { tonic: { letter: "C", alter: 0 }, mode: "Major" };
const COMMON_TIME: Meter = {
  fromMeasure: 0,
  measureLength: 1,
  beatLength: 0.25,
};

/** Which of a repeat's endings, written "m12a" and "m12b", gives the labels of its measure. */
export type Ending = "First" | "Last";

export function readRomanText(
  text: string,
  ending: Ending = "First",
): RomanText {
  const labels: ExpertLabel[] = [];
  const meters: Meter[] = [];
  const afterKeyChange = new WeakSet<ExpertLabel>();
  let key = C_MAJOR;
  let keyBeforeEnding = C_MAJOR;
  let nextMeasure = 0;
  for (const line of text.split(/\r?\n/).map((each) => each.trim())) {
    const copy = COPY.exec(line);
    const measure = MEASURE.exec(line);
    const meter = TIME_SIGNATURE.exec(line);
    if (meter !== null) meters.push(meterOf(meter, nextMeasure));
    else if (copy !== null) {
      const read = copied(labels, copy.slice(1), { key, afterKeyChange });
      labels.push(...read.labels);
      key = read.key;
      nextMeasure = Number(copy[2] ?? copy[1]) + 1;
    } else if (measure !== null && isReadEnding(measure[2], ending)) {
      if (measure[2] === "a") keyBeforeEnding = key;
      if (measure[2] === "b") {
        dropMeasure(labels, Number(measure[1]));
        key = keyBeforeEnding;
      }
      const read = measureLabels(Number(measure[1]), measure[3] ?? "", key);
      for (const label of read.afterKeyChange) afterKeyChange.add(label);
      labels.push(...read.labels);
      key = read.key;
      nextMeasure = Number(measure[1]) + 1;
    }
  }
  const settled = meters.length > 0 ? meters : [COMMON_TIME];
  return {
    beatLength: settled[0]?.beatLength ?? 0.25,
    meters: settled,
    labels,
  };
}

function isReadEnding(written: string | undefined, ending: Ending): boolean {
  return written !== "b" || ending === "Last";
}

/** Removes the labels of the measure, which a later ending replaces. */
function dropMeasure(labels: ExpertLabel[], measure: number) {
  const kept = labels.filter((label) => label.measure !== measure);
  labels.splice(0, labels.length, ...kept);
}

/** The labels on a measure line, those written straight after a key, and the key in effect at the line's end. */
function measureLabels(
  measure: number,
  line: string,
  startKey: Key,
): Readonly<{
  labels: readonly ExpertLabel[];
  afterKeyChange: readonly ExpertLabel[];
  key: Key;
}> {
  const labels: ExpertLabel[] = [];
  const afterKeyChange: ExpertLabel[] = [];
  let key = startKey;
  let isAfterKey = false;
  let beat = 1;
  for (const token of line.split(/\s+/)) {
    const beatToken = BEAT.exec(token);
    const keyToken = KEY.exec(token);
    if (beatToken !== null) beat = beatOf(beatToken[1] ?? "1");
    else if (keyToken !== null) {
      key = keyOf(keyToken);
      isAfterKey = true;
    } else if (token !== "" && !REPEAT_SIGNS.includes(token)) {
      const label = {
        measure,
        beat,
        key,
        numeral: token,
        chord: chordOfNumeral(token, key),
      };
      labels.push(label);
      if (isAfterKey) afterKeyChange.push(label);
      isAfterKey = false;
    }
  }
  return { labels, afterKeyChange, key };
}

/**
 * The numerals of the source measures moved to the measures they are copied to, and the key in effect after them, as music21 reads a copy:
 * a numeral written straight after a key keeps that key, and every other numeral is read in the key in effect where it is copied,
 * so that a recapitulation copied from the exposition is heard in its own key.
 */
function copied(
  labels: readonly ExpertLabel[],
  [to = "", , from = "", fromLast = from]: readonly (string | undefined)[],
  {
    key: startKey,
    afterKeyChange,
  }: Readonly<{ key: Key; afterKeyChange: WeakSet<ExpertLabel> }>,
): Readonly<{ labels: readonly ExpertLabel[]; key: Key }> {
  const shift = Number(to) - Number(from);
  const sources = labels.filter(
    (label) =>
      label.measure >= Number(from) && label.measure <= Number(fromLast),
  );
  const copies: ExpertLabel[] = [];
  let key = startKey;
  for (const source of sources) {
    if (afterKeyChange.has(source)) key = source.key;
    const copy = {
      ...source,
      measure: source.measure + shift,
      key,
      chord: chordOfNumeral(source.numeral, key),
    };
    if (afterKeyChange.has(source)) afterKeyChange.add(copy);
    copies.push(copy);
  }
  return { labels: copies, key };
}

/** A beat such as "2.5", with ".33" and ".66" or ".67" read as thirds of a beat. */
function beatOf(written: string): number {
  const whole = Math.floor(Number(written));
  const fraction = Number(written) - whole;
  const third = [1 / 3, 2 / 3].find((each) => Math.abs(fraction - each) < 0.02);
  return whole + (third ?? fraction);
}

function keyOf([, letter = "C", accidentals = ""]: RegExpExecArray): Key {
  const alter = [...accidentals].reduce(
    (sum, sign) => sum + (sign === "#" ? 1 : -1),
    0,
  );
  const mode = letter === letter.toUpperCase() ? "Major" : "Minor";
  return { tonic: { letter: letter.toUpperCase(), alter }, mode };
}

/**
 * The time signature from the given measure on. The beat is counted as music21 counts it: a dotted note in compound meters such as 6/8 and 12/16,
 * also when marked "fast" (so that "fast 3/8" has one beat to the measure), the lower number's note value when marked "slow",
 * and otherwise the note value of the lower number.
 */
function meterOf(
  [, tempo = "", upper = "4", lower = "4"]: RegExpExecArray,
  fromMeasure: number,
): Meter {
  const unit = 1 / Number(lower);
  const count = Number(upper);
  const isCompound =
    count % 3 === 0 && (count > 3 || tempo.trim().toLowerCase() === "fast");
  const isSlow = tempo.trim().toLowerCase() === "slow";
  return {
    fromMeasure,
    measureLength: unit * count,
    beatLength: isCompound && !isSlow ? unit * 3 : unit,
  };
}
