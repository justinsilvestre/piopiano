/**
 * Detectors for patterns that depend on where notes fall in the beat and on the speed of the beat.
 * Each either returns the notes a pattern covers in an excerpt, or an empty list when the pattern is absent,
 * or tells whether the pattern covers a struck note.
 */
import type { Step } from "#state/score/step.ts";
import type { NoteRef, Struck } from "#state/sightReading/detect.ts";
import * as Detect from "#state/sightReading/detect.ts";

/**
 * Whether a struck note begins off the beat and is held past the next beat.
 * Notes in tuplets are left out, since their off-beat positions are the tuplet's own.
 */
export function isSyncopated({ step, note }: Struck): boolean {
  const startBeat = (step.timestamp - step.measureStart) / step.beatLength;
  const endBeat = startBeat + note.durationWholeNotes / step.beatLength;
  return (
    note.tuplet === undefined &&
    isBetweenBeats(startBeat) &&
    endBeat > Math.ceil(startBeat) + tolerance
  );
}

function isBetweenBeats(beat: number): boolean {
  const offset = beat - Math.floor(beat);
  return offset > tolerance && offset < 1 - tolerance;
}

/**
 * The notes struck at each step after the first where the tempo differs from the step before or words such as rit. mark a change,
 * or at the next step that strikes any if that step strikes none.
 */
export function tempoChanges(steps: readonly Step[]): NoteRef[] {
  const changed: Step[] = [];
  for (const [position, step] of steps.entries()) {
    const previous = steps[position - 1];
    if (previous !== undefined && isTempoChange(previous, step))
      changed.push(step);
  }
  return changed.flatMap((step) => firstStruckFrom(step.index, steps));
}

/** Whether the tempo changes at a step from the step before, or words such as rit. mark a change there. */
export function isTempoChange(previous: Step, step: Step): boolean {
  return (
    step.marksTempoChange || Math.abs(step.bpm - previous.bpm) > bpmTolerance
  );
}

function firstStruckFrom(index: number, steps: readonly Step[]): NoteRef[] {
  for (const step of steps) {
    if (step.index < index) continue;
    const refs = Detect.struckWhere(() => true, [step]);
    if (refs.length > 0) return refs;
  }
  return [];
}

const tolerance = 1.0e-6;

/** How far apart two tempos in beats per minute may be and still count as the same. */
const bpmTolerance = 0.5;
