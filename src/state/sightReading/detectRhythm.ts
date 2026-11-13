/**
 * Detectors for patterns of time signature, note values, rests, and markings on notes.
 * Each either returns the notes a pattern covers in an excerpt, or an empty list when the pattern is absent,
 * or tells whether the pattern covers a struck note.
 */
import { sort } from "#core/compare.ts";
import { map2 } from "#core/list.ts";
import type { Hand } from "#state/score/hand.ts";
import type { Articulation, NoteValue } from "#state/score/notation.ts";
import type { Note, Rest, Step } from "#state/score/step.ts";
import type { NoteRef, Struck } from "#state/sightReading/detect.ts";
import * as Detect from "#state/sightReading/detect.ts";

/** Whether a note is struck while the given time signature is in effect, given as beats and the value of one beat. */
export function isInTime(
  beats: number,
  beatType: number,
  each: Struck,
): boolean {
  return (
    each.step.timeSignature.beats === beats &&
    each.step.timeSignature.beatType === beatType
  );
}

/** Whether a struck note is written with the given value and number of dots. */
export function hasValue(
  value: NoteValue,
  dots: number,
  each: Struck,
): boolean {
  return isWritten(value, dots, each.note);
}

/**
 * A dotted note of the first value followed, in the same hand, by an undotted note of the second, as in a dotted quarter and an eighth.
 * Covers both notes.
 */
export function dottedPair(
  long: NoteValue,
  short: NoteValue,
  steps: readonly Step[],
): NoteRef[] {
  return Detect.byHand((hand, handSteps) => {
    const struckSteps = Detect.inHandSteps(hand, handSteps);
    return map2(
      (first, next) => pairRefs(long, short, first, next),
      struckSteps,
      struckSteps.slice(1),
    ).flat();
  }, steps);
}

/** The notes of a dotted note of the first value and an undotted note of the second struck right after it by the same hand, or none when the two strikes are not such a pair. */
export function pairRefs(
  long: NoteValue,
  short: NoteValue,
  [firstStep, firstNotes]: readonly [Step, readonly Note[]],
  [nextStep, nextNotes]: readonly [Step, readonly Note[]],
): NoteRef[] {
  const longs = firstNotes.filter((note) => isWritten(long, 1, note));
  const shorts = nextNotes.filter((note) => isWritten(short, 0, note));
  if (longs.length === 0 || shorts.length === 0) return [];
  return [...refsAt(firstStep, longs), ...refsAt(nextStep, shorts)];
}

/** The notes that start a tie: for each note held over by a tie, the struck note it continues. */
export function tied(steps: readonly Step[]): NoteRef[] {
  return Detect.byHand((hand, handSteps) => tieStarts(hand, handSteps), steps);
}

function tieStarts(hand: Hand, steps: readonly Step[]): NoteRef[] {
  const latest = new Map<number, NoteRef>();
  const starts: NoteRef[] = [];
  for (const step of steps) tieStep(hand, step, latest, starts);
  return starts;
}

/**
 * Keeps the latest struck note of each pitch in `latest` and adds the struck note behind each tied continuation to `starts`.
 * Both are changed in place, and belong to the caller alone.
 */
function tieStep(
  hand: Hand,
  step: Step,
  latest: Map<number, NoteRef>,
  starts: NoteRef[],
): void {
  const notes = step.notes.filter((note) => note.hand === hand);
  for (const note of notes) {
    const continued = note.tiedFromPrevious ? latest.get(note.midi) : undefined;
    if (continued !== undefined) starts.push(continued);
  }
  for (const note of notes)
    if (!note.tiedFromPrevious)
      latest.set(note.midi, { stepIndex: step.index, midi: note.midi });
}

/**
 * For each rest that passes the test, the first notes the resting hand strikes after it.
 * A rest that fills a pickup measure, which is shorter than its time signature, is not taken as a whole-measure rest, since it is written with its own value.
 */
export function rests(
  isCounted: (rest: Rest) => boolean,
  steps: readonly Step[],
): NoteRef[] {
  return Detect.unique([
    ...restRefs(isCounted, "RightHand", steps),
    ...restRefs(isCounted, "LeftHand", steps),
  ]);
}

/**
 * The first notes a hand strikes after each of its rests that passes the test, in no particular order.
 * "After" means at a step with a higher index, and "first" means first in the order of the steps,
 * so each rest's notes are those of the first step in the order of the steps whose index exceeds every index before it and the rest's own.
 */
function restRefs(
  isCounted: (rest: Rest) => boolean,
  hand: Hand,
  steps: readonly Step[],
): NoteRef[] {
  const restIndexes = sort(
    steps
      .filter((step) =>
        step.rests.some(
          (rest) => rest.hand === hand && isCounted(asWritten(step, rest)),
        ),
      )
      .map((step) => step.index),
  );
  return firstStruckAfterEach(
    restIndexes,
    increasingStrikes(Detect.inHandSteps(hand, steps)),
  );
}

/** The strikes whose step index is higher than that of every strike before them. */
function increasingStrikes(
  strikes: readonly (readonly [Step, readonly Note[]])[],
): (readonly [Step, readonly Note[]])[] {
  const kept: (readonly [Step, readonly Note[]])[] = [];
  let highest: number | undefined;
  for (const strike of strikes) {
    if (highest === undefined || strike[0].index > highest) {
      highest = strike[0].index;
      kept.push(strike);
    }
  }
  return kept;
}

/** For each index, in increasing order, the notes of the first of the increasing strikes that comes after it. */
function firstStruckAfterEach(
  indexes: readonly number[],
  strikes: readonly (readonly [Step, readonly Note[]])[],
): NoteRef[] {
  const groups: NoteRef[][] = [];
  let position = 0;
  for (const index of indexes) {
    let strike = strikes[position];
    while (strike !== undefined && strike[0].index <= index) {
      position++;
      strike = strikes[position];
    }
    if (strike === undefined) break;
    groups.push(refsAt(strike[0], strike[1]));
  }
  return groups.reverse().flat();
}

/** A rest as written at a step: one that fills a measure shorter than its time signature, as a pickup is, is not taken as a whole-measure rest. */
export function asWritten(step: Step, rest: Rest): Rest {
  return {
    ...rest,
    wholeMeasure:
      rest.wholeMeasure &&
      rest.durationWholeNotes >=
        step.timeSignature.beats / step.timeSignature.beatType - 1.0e-6,
  };
}

export function hasArticulation(marking: Articulation, each: Struck): boolean {
  return each.note.articulations.includes(marking);
}

export function isInTriplet(each: Struck): boolean {
  return each.note.tuplet === 3;
}

/** Whether a struck note has an ornament or a tremolo, which MusicXML writes as an ornament, or is preceded by grace notes. */
export function hasOrnament(each: Struck): boolean {
  return each.note.ornament !== undefined || each.note.tremolo !== undefined;
}

/** Whether a note is struck with the given value and dots. A note with a tremolo is played as many quicker notes, so it has no single value. */
function isWritten(value: NoteValue, dots: number, note: Note): boolean {
  return (
    note.value === value &&
    note.dots === dots &&
    !note.tiedFromPrevious &&
    note.tremolo === undefined
  );
}

function refsAt(step: Step, notes: readonly Note[]): NoteRef[] {
  return notes.map((note) => ({ stepIndex: step.index, midi: note.midi }));
}
