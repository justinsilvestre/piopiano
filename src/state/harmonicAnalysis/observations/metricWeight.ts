/** How strongly the meter accents a moment of a measure. */
import type { TimeSignature } from "#state/score/measure.ts";

/** The weight of a moment on a beat: a pulse at the level of the beat and at both its subdivisions. */
export const BEAT_WEIGHT = 3;

/** Times closer than this are the same time. */
const TOLERANCE = 1 / 1024;

/**
 * The number of levels of the meter that have a pulse at the given position in the measure, in whole notes from its start.
 * The levels are the measure, its half when it divides into two equal groups of beats, the beat, and two subdivisions of the beat.
 * So in 4/4 the downbeat weighs 5, beat 3 weighs 4, beats 2 and 4 weigh 3, and the eighth notes between them weigh 2.
 */
export function metricWeight(
  positionInMeasure: number,
  timeSignature: TimeSignature,
): number {
  return levelsOf(timeSignature).filter((length) =>
    isMultipleOf(positionInMeasure, length),
  ).length;
}

/** The length of one beat, in whole notes. Compound meters such as 6/8 count dotted beats. */
export function beatLengthOf(timeSignature: TimeSignature): number {
  return isCompound(timeSignature)
    ? 3 / timeSignature.beatType
    : 1 / timeSignature.beatType;
}

function levelsOf(timeSignature: TimeSignature): readonly number[] {
  const measure = timeSignature.beats / timeSignature.beatType;
  const beat = beatLengthOf(timeSignature);
  const beatsPerMeasure = Math.round(measure / beat);
  const half =
    beatsPerMeasure >= 4 && beatsPerMeasure % 2 === 0 ? [measure / 2] : [];
  return [measure, ...half, beat, beat / 2, beat / 4];
}

function isCompound(timeSignature: TimeSignature): boolean {
  return timeSignature.beats % 3 === 0 && timeSignature.beats > 3;
}

function isMultipleOf(position: number, length: number): boolean {
  const ratio = position / length;
  return Math.abs(ratio - Math.round(ratio)) * length < TOLERANCE;
}
