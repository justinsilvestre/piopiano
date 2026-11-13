/**
 * The facts about each written measure that section suggestions are worked out from.
 * Repeats are expanded in the step model, so a repeated measure appears there more than once;
 * the outline keeps each written measure once, with the notes of its first time through,
 * placed on one timeline in written order.
 */
import { modBy } from "#core/basics.ts";
import { sort } from "#core/compare.ts";
import type { Hand } from "#state/score/hand.ts";
import type { Key } from "#state/score/key.ts";
import type { Tally } from "#state/score/keyFinding.ts";
import * as KeyFinding from "#state/score/keyFinding.ts";
import type { Measure } from "#state/score/measure.ts";
import type { Step } from "#state/score/step.ts";

export type Outline = readonly MeasureFacts[];

/**
 * A written measure with the steps of its first time through, retimed to written order,
 * the notes that sound during it, a fingerprint of the notes struck in it, and what finding its key needs.
 */
export type MeasureFacts = Readonly<{
  measure: Measure;
  steps: readonly Step[];
  sounding: readonly Sounding[];
  fingerprint: readonly number[];
  tally: Tally;
}>;

/**
 * A note on the written timeline, in whole notes. A note held across a barline sounds in each measure it reaches,
 * but is `struck` only in the measure where it begins.
 */
export type Sounding = Readonly<{
  start: number;
  end: number;
  midi: number;
  hand: Hand;
  struck: boolean;
}>;

export function build(
  measures: readonly Measure[],
  steps: readonly Step[],
): Outline {
  const byMeasure = firstPasses(measures, steps);
  const built: MeasureFacts[] = [];
  let heldOver: readonly Sounding[] = [];
  for (const measure of measures) {
    const own = byMeasure.get(measure.index) ?? [];
    const struck = own.flatMap(soundingOf);
    const end = measure.start + measure.length;
    built.push({
      measure,
      steps: own,
      sounding: [
        ...heldOver.map((note) => ({ ...note, struck: false })),
        ...struck,
      ],
      fingerprint: fingerprintOf(measure, own),
      tally: KeyFinding.tally(own),
    });
    heldOver = [...heldOver, ...struck].filter(
      (note) => note.end > end + epsilon,
    );
  }
  return built;
}

export function facts(
  index: number,
  outline: Outline,
): MeasureFacts | undefined {
  return outline[index];
}

export function lastIndex(outline: Outline): number {
  return outline.length - 1;
}

/** The key of an inclusive range of measure positions, if one stands out clearly. */
export function keyOf(
  first: number,
  last: number,
  outline: Outline,
): Key | undefined {
  return KeyFinding.ofTally(
    KeyFinding.combine(
      outline
        .slice(Math.max(0, first), last + 1)
        .map((measureFacts) => measureFacts.tally),
    ),
  );
}

/**
 * The steps of each measure's first time through, keyed by measure position, with their timestamps moved to written order.
 * A measure's first time through ends when the steps move on to another measure.
 */
function firstPasses(
  measures: readonly Measure[],
  steps: readonly Step[],
): ReadonlyMap<number, readonly Step[]> {
  const starts = new Map(
    measures.map((measure) => [measure.index, measure.start] as const),
  );
  const passes = new Map<number, Step[]>();
  let current = -1;
  for (const step of steps) {
    if (step.measureIndex !== current && passes.has(step.measureIndex)) {
      current = -1;
      continue;
    }
    const pass = passes.get(step.measureIndex);
    if (pass === undefined)
      passes.set(step.measureIndex, [retimed(starts, step)]);
    else pass.push(retimed(starts, step));
    current = step.measureIndex;
  }
  return passes;
}

function retimed(starts: ReadonlyMap<number, number>, step: Step): Step {
  const start = starts.get(step.measureIndex);
  if (start === undefined) return step;
  return {
    ...step,
    timestamp: start + step.timestamp - step.measureStart,
    measureStart: start,
  };
}

function soundingOf(step: Step): readonly Sounding[] {
  return step.notes
    .filter((note) => !note.tiedFromPrevious)
    .map((note) => ({
      start: step.timestamp,
      end: step.timestamp + note.durationWholeNotes,
      midi: note.midi,
      hand: note.hand,
      struck: true,
    }));
}

/**
 * The notes struck in a measure as a sorted list of numbers, each standing for one note's onset within the measure and its pitch.
 * Two notes at the same onset a semitone apart differ by one, so adding an interval to every number transposes the measure.
 */
function fingerprintOf(
  measure: Measure,
  steps: readonly Step[],
): readonly number[] {
  return sort(
    steps.flatMap((step) =>
      step.notes
        .filter((note) => !note.tiedFromPrevious)
        .map(
          (note) =>
            Math.round((step.timestamp - measure.start) * onsetResolution) *
              pitchSpacing +
            note.midi,
        ),
    ),
  );
}

/** The pitch of one note of a fingerprint. */
export function pitchOf(fingerprintNumber: number): number {
  return modBy(pitchSpacing, fingerprintNumber);
}

/** Onsets are counted in units of this fraction of a whole note. */
const onsetResolution = 960;

/** Leaves room for any transposition between onsets, since MIDI pitches lie between 0 and 127. */
const pitchSpacing = 1000;

const epsilon = 1.0e-6;
