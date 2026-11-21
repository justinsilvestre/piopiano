/**
 * Turns a score's steps, which come in the order a performance plays them, into the order the score is written:
 * each written measure once, the last of each set of numbered endings in place of the earlier ones, and no repeats.
 */
import type { Measure } from "#state/score/measure.ts";
import type { Step } from "#state/score/step.ts";

/** The steps and the measures kept, each measure starting where the kept measure before it ends, and the steps numbered from 0. */
export type WrittenOrder = Readonly<{
  steps: readonly Step[];
  measures: readonly Measure[];
}>;

/** The written order of the steps, given the score's measures as written. */
export function writtenOrderOf(
  played: readonly Step[],
  measures: readonly Measure[],
): WrittenOrder {
  const kept = movedTogether(measures.filter(isNotLeftOutEnding(measures)));
  const startOf = new Map(kept.map((each) => [each.index, each.start]));
  const steps = firstVisitsOf(played)
    .filter((step) => startOf.has(step.measureIndex))
    .sort((one, other) => one.measureIndex - other.measureIndex)
    .map((step, index) => {
      const start = startOf.get(step.measureIndex) ?? step.measureStart;
      const shift = start - step.measureStart;
      return {
        ...step,
        index,
        timestamp: step.timestamp + shift,
        measureStart: start,
      };
    });
  return { steps, measures: kept };
}

/** Whether a measure lies outside numbered endings, or in the last ending of the run of endings it belongs to. */
function isNotLeftOutEnding(measures: readonly Measure[]) {
  return (measure: Measure) => {
    if (measure.ending === undefined) return true;
    let last = measure.ending;
    for (const later of measures.slice(measure.index + 1)) {
      if (later.ending === undefined) break;
      last = Math.max(last, later.ending);
    }
    return measure.ending === last;
  };
}

/** The measures, each moved to start where the one before it ends. */
function movedTogether(measures: readonly Measure[]): readonly Measure[] {
  let start = measures[0]?.start ?? 0;
  return measures.map((measure) => {
    const moved = { ...measure, start };
    start += measure.length;
    return moved;
  });
}

/**
 * The steps of each measure's first visit, in the order they are played; later visits, as repeats make, are left out.
 * A measure repeated on its own is visited again where the steps go back to its start.
 */
export function firstVisitsOf(played: readonly Step[]): readonly Step[] {
  const finished = new Set<number>();
  let previous: Step | undefined;
  return played.filter((step) => {
    const startsVisit =
      step.measureIndex !== previous?.measureIndex ||
      step.timestamp <= previous.timestamp;
    if (startsVisit && previous) finished.add(previous.measureIndex);
    previous = step;
    return !finished.has(step.measureIndex);
  });
}
