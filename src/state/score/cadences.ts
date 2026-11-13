/**
 * Finds strong authentic cadences: places where the music comes to a clear close in its key,
 * with the tonic chord arriving over the tonic in the bass right after the dominant chord.
 * They are found from the notes alone, beat by beat.
 *
 * - **Local keys.** The key of the music in windows of 4, 8, and 16 measures ending with each measure
 *   gives up to three possible tonics there.
 * - **Harmony.** A beat is a tonic chord when the tonic sounds and the notes of the tonic chord
 *   (counting both thirds) fill at least 60% of its sounding time, and a dominant chord when the
 *   leading tone or the second degree sounds and the notes of the dominant seventh chord fill 60%.
 *   A candidate is a tonic chord with the tonic lowest, right after a dominant chord.
 * - **Signs of closing.** A candidate earns a point for each of these: the melody lands on the tonic;
 *   the melody note is held longer than usual; the upper staff rests after it; the tonic chord lasts two beats;
 *   the arrival falls in the fourth bar of a group of four; it lies in the last two measures.
 * - **Selection.** Candidates with four points or more count. The best one in each measure is kept,
 *   and any that another within three measures outscores is dropped.
 *
 * Half cadences, which end on the dominant, are not looked for, since this method finds almost none of them.
 */

import { idiv, modBy, range } from "#core/basics.ts";
import { sort } from "#core/compare.ts";
import {
  groupWhile,
  map2,
  maximum,
  minimum,
  sum,
  unique,
  uniqueBy,
} from "#core/list.ts";
import * as Key from "#state/score/key.ts";
import * as Measure from "#state/score/measure.ts";
import * as Outline from "#state/score/outline.ts";

/** A cadence closing in `key`, arriving in the measure at position `measure`. */
export type Cadence = Readonly<{
  measure: number;
  key: Key.Key;
  points: number;
}>;

type Beat = Readonly<{
  measure: number;
  time: number;
  length: number;
}>;

/** The window lengths, in measures, over which local keys are worked out. */
const keyWindows = [4, 8, 16] as const;

const chordShare = 0.6;

const strongPoints = 4;

/** How many measures apart two cadences may be for the stronger one to replace the weaker. */
const spacing = 3;

const epsilon = 1.0e-6;

export function find(outline: Outline.Outline): Cadence[] {
  const beats = beatGrid(outline);
  const keys = outline.map((_, position) => localKeys(outline, position));
  const found: Cadence[] = [];
  for (const index of range(1, beats.length - 1)) {
    const cadence = candidateAt(outline, beats, keys, index);
    if (cadence !== undefined && cadence.points >= strongPoints)
      found.push(cadence);
  }
  return strongestNearby(strongestPerMeasure(found));
}

// BEATS AND NOTES

/**
 * Every beat of every measure. A short measure that completes the bar before it, or a pickup, has its beats placed
 * as if it ended where the bar does, so that its beats line up with the time signature.
 */
function beatGrid(outline: Outline.Outline): Beat[] {
  const beats: Beat[] = [];
  let previousShort = false;
  for (const [position, facts] of outline.entries()) {
    const measure = facts.measure;
    const length = Measure.beatLength(measure);
    const short = Measure.isPickup(measure);
    const offset =
      short && (position === 0 || previousShort)
        ? Measure.nominalLength(measure) - measure.length
        : 0;
    const first = fractionalPart(-offset / length) * length;
    beatsFrom(
      beats,
      measure.index,
      measure.start,
      measure.length,
      length,
      first,
    );
    previousShort = short;
  }
  return beats;
}

function beatsFrom(
  beats: Beat[],
  index: number,
  start: number,
  measureLength: number,
  beatLength: number,
  first: number,
): void {
  let position = first;
  while (position < measureLength - epsilon) {
    beats.push({ measure: index, time: start + position, length: beatLength });
    position = position + beatLength;
  }
}

function fractionalPart(value: number): number {
  return value - Math.floor(value);
}

function notesIn(
  outline: Outline.Outline,
  position: number,
): readonly Outline.Sounding[] {
  return Outline.facts(position, outline)?.sounding ?? [];
}

/** The notes sounding at any moment during a beat. */
function sounding(outline: Outline.Outline, beat: Beat): Outline.Sounding[] {
  return notesIn(outline, beat.measure).filter(
    (note) =>
      note.start < beat.time + beat.length - epsilon &&
      note.end > beat.time + epsilon,
  );
}

/** The top upper-staff note sounding at the start of the beat, or else the top one struck during it. */
function melody(
  notes: readonly Outline.Sounding[],
  beat: Beat,
): number | undefined {
  const upper = notes.filter((note) => note.hand === "RightHand");
  const atStart = upper.filter((note) => note.start <= beat.time + epsilon);
  return maximum(
    (atStart.length === 0 ? upper : atStart).map((note) => note.midi),
  );
}

/** How much of a beat's sounding time each pitch class takes, listed by semitones above the tonic. */
function shares(
  notes: readonly Outline.Sounding[],
  beat: Beat,
  tonic: number,
): readonly number[] {
  const end = beat.time + beat.length;
  let totals: readonly number[] = new Array<number>(12).fill(0);
  for (const note of notes)
    totals = addAt(
      modBy(12, note.midi - tonic),
      Math.min(note.end, end) - Math.max(note.start, beat.time),
      totals,
    );
  const whole = sum(totals);
  return whole > 0 ? totals.map((total) => total / whole) : totals;
}

function addAt(
  position: number,
  amount: number,
  values: readonly number[],
): readonly number[] {
  const added = [...values];
  if (position >= 0 && position < added.length)
    added[position] = amount + (values[position] ?? 0);
  return added;
}

function shareOf(
  degrees: readonly number[],
  values: readonly number[],
): number {
  return sum(degrees.map((degree) => values[degree] ?? 0));
}

// HARMONY

/** The keys found over each window of measures ending with this one, at most one for each tonic. */
function localKeys(outline: Outline.Outline, position: number): Key.Key[] {
  const found: Key.Key[] = [];
  for (const windowLength of keyWindows) {
    const key = Outline.keyOf(position - windowLength + 1, position, outline);
    if (key !== undefined) found.push(key);
  }
  return uniqueBy((key) => Key.pitchClassOf(key.tonic), found);
}

function isTonicChord(values: readonly number[]): boolean {
  return (
    shareOf([0], values) > 0 && shareOf([0, 3, 4, 7], values) >= chordShare
  );
}

function isDominantChord(values: readonly number[]): boolean {
  return (
    shareOf([11, 2], values) > 0 && shareOf([7, 11, 2, 5], values) >= chordShare
  );
}

function candidateAt(
  outline: Outline.Outline,
  beats: readonly Beat[],
  keys: readonly (readonly Key.Key[])[],
  index: number,
): Cadence | undefined {
  const beat = beats[index];
  const previous = index >= 1 ? beats[index - 1] : undefined;
  if (beat === undefined || previous === undefined) return undefined;
  const notes = sounding(outline, beat);
  const previousNotes = sounding(outline, previous);
  const isArrival = (key: Key.Key): boolean => {
    const tonic = Key.pitchClassOf(key.tonic);
    const bass = minimum(notes.map((note) => note.midi));
    return (
      (bass === undefined ? false : modBy(12, bass - tonic) === 0) &&
      isTonicChord(shares(notes, beat, tonic)) &&
      isDominantChord(shares(previousNotes, previous, tonic))
    );
  };
  const arrival = (keys[beat.measure] ?? []).find(isArrival);
  return arrival === undefined
    ? undefined
    : {
        measure: beat.measure,
        key: arrival,
        points: cues(outline, beats, index, arrival).filter(Boolean).length,
      };
}

// SIGNS OF CLOSING

function cues(
  outline: Outline.Outline,
  beats: readonly Beat[],
  index: number,
  key: Key.Key,
): boolean[] {
  const beat = beats[index];
  if (beat === undefined) return [];
  const tonic = Key.pitchClassOf(key.tonic);
  const [upperWait, typicalGap] = wait(outline, beat);
  const isTonicAt = (position: number): boolean => {
    const other = position >= 0 ? beats[position] : undefined;
    return (
      other !== undefined &&
      isTonicChord(shares(sounding(outline, other), other, tonic))
    );
  };
  const pitch = melody(sounding(outline, beat), beat);
  return [
    pitch === undefined ? false : modBy(12, pitch - tonic) === 0,
    upperWait >= Math.max(1.5 * typicalGap, 1) - epsilon,
    restFollows(outline, beat),
    isTonicAt(index) && isTonicAt(index + 1),
    modBy(4, beat.measure - firstFullMeasure(outline)) === 3,
    Outline.lastIndex(outline) - beat.measure <= 1,
  ];
}

function firstFullMeasure(outline: Outline.Outline): number {
  const facts = Outline.facts(0, outline);
  return facts !== undefined && Measure.isPickup(facts.measure) ? 1 : 0;
}

/**
 * How many beats pass before the upper staff strikes again after this beat,
 * and the typical gap, in beats, between its notes just before it.
 */
function wait(outline: Outline.Outline, beat: Beat): readonly [number, number] {
  const onsets = unique(
    sort(
      range(beat.measure - 1, beat.measure + 1)
        .flatMap((position) => notesIn(outline, position))
        .filter((note) => note.struck && note.hand === "RightHand")
        .map((note) => note.start),
    ),
  );
  const before = [
    ...onsets.filter((onset) => onset < beat.time - epsilon).slice(-8),
    beat.time,
  ];
  const gaps = sort(map2((a, b) => a - b, before.slice(1), before));
  const typical = gaps[idiv(gaps.length, 2)] ?? beat.length;
  const next = onsets.find((onset) => onset > beat.time + epsilon);
  const waited = next === undefined ? 4 * beat.length : next - beat.time;
  return [waited / beat.length, typical / beat.length];
}

/** Whether the upper staff falls silent after the note it sounds at this beat, before its next note. */
function restFollows(outline: Outline.Outline, beat: Beat): boolean {
  const upper = [beat.measure, beat.measure + 1]
    .flatMap((position) => notesIn(outline, position))
    .filter((note) => note.hand === "RightHand");
  const next = minimum(
    upper
      .filter((note) => note.start > beat.time + epsilon)
      .map((note) => note.start),
  );
  if (next === undefined) return false;
  const held =
    maximum(
      upper
        .filter(
          (note) => note.start <= beat.time + epsilon && note.end > beat.time,
        )
        .map((note) => note.end),
    ) ?? beat.time;
  return held < next - epsilon;
}

// SELECTION

function strongestPerMeasure(cadences: readonly Cadence[]): Cadence[] {
  return groupWhile((a, b) => a.measure === b.measure, cadences).map(
    ([first, rest]) => {
      let best = first;
      for (const next of rest) if (next.points >= best.points) best = next;
      return best;
    },
  );
}

function strongestNearby(cadences: readonly Cadence[]): Cadence[] {
  const outscores = (other: Cadence, cadence: Cadence): boolean =>
    other.points > cadence.points ||
    (other.points === cadence.points && other.measure > cadence.measure);
  return cadences.filter(
    (cadence) =>
      !cadences.some(
        (other) =>
          Math.abs(other.measure - cadence.measure) > 0 &&
          Math.abs(other.measure - cadence.measure) <= spacing &&
          outscores(other, cadence),
      ),
  );
}
