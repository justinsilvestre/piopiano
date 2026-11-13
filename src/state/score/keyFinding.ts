/**
 * Works out the key of music from its notes, in the usual way for written music.
 * It measures how long each pitch class sounds (a pitch class is a note name regardless of octave, such as every C),
 * compares that with typical distributions for each of the 24 major and minor keys,
 * and favors the two keys that match the key signature.
 * When no key stands out clearly, the result is no key.
 *
 * The tuning constants are checked against a reference set of scores whose keys are known.
 */

import { modBy, range } from "#core/basics.ts";
import { sortBy } from "#core/compare.ts";
import * as Dict from "#core/dict.ts";
import { map2, maximumBy, minimumBy } from "#core/list.ts";
import * as Key from "#state/score/key.ts";
import * as KeyProfile from "#state/score/keyProfile.ts";
import type { Mode } from "#state/score/keySignature.ts";
import type { Note, Step } from "#state/score/step.ts";

/** The key of a range of steps, such as a section, or nothing when no key stands out clearly. */
export function ofSteps(steps: readonly Step[]): Key.Key | undefined {
  return ofTally(tally(steps));
}

/**
 * What finding a key needs to know about some music: how long each pitch class and each key signature sounds,
 * and where the music begins and ends. Tallies of neighbouring stretches of music can be combined,
 * which is faster than going through their notes again.
 */
export type Tally = Readonly<{
  durations: readonly number[];
  signatures: ReadonlyMap<number, number>;
  start: number;
  end: number;
}>;

export function tally(steps: readonly Step[]): Tally {
  const struck = steps.flatMap(struckNotes);
  let start = Number.POSITIVE_INFINITY;
  let end = Number.NEGATIVE_INFINITY;
  for (const [step, note] of struck) {
    start = Math.min(start, step.timestamp);
    end = Math.max(end, step.timestamp + note.durationWholeNotes);
  }
  return {
    durations: pitchClassDurations(struck),
    signatures: signatureDurations(struck),
    start,
    end,
  };
}

/** The tally of the music that the given tallies cover together. */
export function combine(tallies: readonly Tally[]): Tally {
  let total = tally([]);
  for (const next of tallies) total = add(next, total);
  return total;
}

/** Adds a tally to the tally of the music before it. */
export function add(next: Tally, total: Tally): Tally {
  const signatures = new Map(total.signatures);
  for (const [fifths, duration] of next.signatures)
    signatures.set(fifths, duration + (signatures.get(fifths) ?? 0));
  return {
    durations: map2((a, b) => a + b, next.durations, total.durations),
    signatures,
    start: Math.min(next.start, total.start),
    end: Math.max(next.end, total.end),
  };
}

/** The key of the music a tally covers, or nothing when no key stands out clearly. */
export function ofTally(counted: Tally): Key.Key | undefined {
  if (counted.end - counted.start < minimumWholeNotes) return undefined;
  const fifths = predominantFifths(counted.signatures);
  const best = bestCandidate(candidates(fifths, counted.durations));
  return best === undefined ? undefined : spell(fifths, best);
}

/**
 * The key of a whole piece: taken from the score when it states the mode of its opening signature,
 * and otherwise worked out with the most weight on how the piece begins and ends.
 */
export function ofPiece(steps: readonly Step[]): Key.Key | undefined {
  const first = steps[0];
  const stated = first === undefined ? undefined : statedKey(first);
  return stated === undefined ? detectedKeyOfPiece(steps) : stated;
}

/**
 * The reference distributions that measured pitch classes are compared with.
 * Bellman–Budge is used rather than Aarden–Essen, whose minor profile often mistakes a major key for its relative minor.
 */
const profile = KeyProfile.bellmanBudge;

/** How much is added to the correlation of the two keys that match the key signature in effect. */
const signatureBonus = 0.1;

/** How far the best key's score must stand above the next best's for a key to be shown. */
const margin = 0.05;

/**
 * The shortest stretch of music, in whole notes from the first note's start to the last note's end,
 * whose key is worked out.
 */
const minimumWholeNotes = 2;

/** The share of a piece's length that counts as its opening, and likewise as its closing. */
const outerShare = 0.15;

type Candidate = Readonly<{
  pitchClass: number;
  mode: Mode;
  score: number;
}>;

/**
 * The notes struck at a step, leaving out continuations of tied notes,
 * since a tie's first note already carries the combined length.
 */
function struckNotes(step: Step): (readonly [Step, Note])[] {
  return step.notes
    .filter((note) => !note.tiedFromPrevious)
    .map((note) => [step, note] as const);
}

/** How long each pitch class sounds in total, in whole notes, starting from C. */
function pitchClassDurations(
  struck: readonly (readonly [Step, Note])[],
): number[] {
  const totals = new Array<number>(12).fill(0);
  for (const [, note] of struck) {
    const pitchClass = modBy(12, note.midi);
    totals[pitchClass] = note.durationWholeNotes + (totals[pitchClass] ?? 0);
  }
  return totals;
}

/** How long notes sound under each key signature, keyed by its number of sharps or flats. */
function signatureDurations(
  struck: readonly (readonly [Step, Note])[],
): Map<number, number> {
  const durations = new Map<number, number>();
  for (const [step, note] of struck) {
    const fifths = step.keySignature.fifths;
    durations.set(
      fifths,
      note.durationWholeNotes + (durations.get(fifths) ?? 0),
    );
  }
  return durations;
}

/** The number of sharps or flats in the key signature under which the notes sound longest. */
function predominantFifths(signatures: ReadonlyMap<number, number>): number {
  const found = maximumBy(([, duration]) => duration, Dict.toList(signatures));
  return found === undefined ? 0 : found[0];
}

function candidates(fifths: number, durations: readonly number[]): Candidate[] {
  const measured = KeyProfile.prepare(durations);
  return references.map((reference) => candidate(fifths, measured, reference));
}

/** The profile of each of the 24 major and minor keys, listed from C and prepared for comparison. */
const references = range(0, 11).flatMap(
  (pitchClass): (readonly [number, Mode, KeyProfile.Prepared])[] => [
    [
      pitchClass,
      "Major",
      KeyProfile.prepare(KeyProfile.rotated(pitchClass, profile.major)),
    ],
    [
      pitchClass,
      "Minor",
      KeyProfile.prepare(KeyProfile.rotated(pitchClass, profile.minor)),
    ],
  ],
);

function candidate(
  fifths: number,
  measured: KeyProfile.Prepared,
  reference: readonly [number, Mode, KeyProfile.Prepared],
): Candidate {
  const [pitchClass, mode, prepared] = reference;
  const bonus =
    Key.pitchClassOf(Key.fromSignature(mode, fifths).tonic) === pitchClass
      ? signatureBonus
      : 0;
  return {
    pitchClass,
    mode,
    score: KeyProfile.correlationOf(measured, prepared) + bonus,
  };
}

function bestCandidate(all: readonly Candidate[]): Candidate | undefined {
  const [best, runnerUp] = sortBy((each) => -each.score, all);
  if (best === undefined || runnerUp === undefined) return undefined;
  return best.score - runnerUp.score >= margin ? best : undefined;
}

/**
 * Spells a key as the signature does when it is one of the signature's two keys,
 * and otherwise with as few sharps or flats as possible, leaning towards the signature's sharps or flats on a tie.
 */
function spell(fifths: number, found: Candidate): Key.Key {
  const options = range(-7, 7).filter(
    (option) =>
      Key.pitchClassOf(Key.fromSignature(found.mode, option).tonic) ===
      found.pitchClass,
  );
  const chosen = options.includes(fifths)
    ? fifths
    : (minimumBy(
        (option) => [Math.abs(option), leaningAway(fifths, option)],
        options,
      ) ?? 0);
  return Key.fromSignature(found.mode, chosen);
}

/** 0 when a signature leans the same way as the predominant one (sharps when it has sharps, otherwise flats), and 1 otherwise. */
function leaningAway(predominant: number, option: number): number {
  return option > 0 === predominant > 0 ? 0 : 1;
}

function statedKey(step: Step): Key.Key | undefined {
  const mode = step.keySignature.mode;
  return mode === undefined
    ? undefined
    : Key.fromSignature(mode, step.keySignature.fifths);
}

/**
 * The key the piece's opening and closing agree on, or else the key of the whole piece.
 * The opening and closing each cover a share of the piece's length, but never less than the minimum length a key needs.
 */
function detectedKeyOfPiece(steps: readonly Step[]): Key.Key | undefined {
  let start = Number.POSITIVE_INFINITY;
  let end = Number.NEGATIVE_INFINITY;
  for (const step of steps) {
    start = Math.min(start, step.timestamp);
    end = Math.max(end, step.timestamp);
  }
  if (steps.length === 0) {
    start = 0;
    end = 0;
  }
  const portion = Math.max(minimumWholeNotes, outerShare * (end - start));
  const opening = ofSteps(
    steps.filter((step) => step.timestamp < start + portion),
  );
  const closing = ofSteps(
    steps.filter((step) => step.timestamp >= end - portion),
  );
  if (
    opening !== undefined &&
    closing !== undefined &&
    Key.isSameKey(opening, closing)
  )
    return opening;
  return ofSteps(steps);
}
