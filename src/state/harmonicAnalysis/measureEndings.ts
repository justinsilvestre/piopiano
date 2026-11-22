/**
 * The measures of a passage named as a score with first and second endings numbers them, where the passage takes the second ending and leaves
 * the first unplayed: the first ending's measure as "24a" and the second ending's as "24b", as the When in Rome analyses write them.
 */
import type {
  MeasurePlace,
  UnplayedMeasure,
} from "#state/harmonicAnalysis/position.ts";

/** A step of the passage: when it is heard, in whole notes from the start, and the index of the score's measure it is written in. */
type Step = Readonly<{ timestamp: number; measureIndex: number }>;

/**
 * The passage's measures, each named where it is a second ending, and the measures of the score left unplayed before them.
 * A measure of the score skipped between two measures heard one after the other is a first ending, since the passage takes no repeat.
 */
export function measuresWithEndings(
  measures: readonly MeasurePlace[],
  steps: readonly Step[],
): Readonly<{
  measures: readonly MeasurePlace[];
  unplayed: readonly UnplayedMeasure[];
}> {
  const indices = measures.map((measure) => scoreMeasureOf(measure, steps));
  const named = [...measures];
  const unplayed: UnplayedMeasure[] = [];
  for (let at = 1; at < measures.length; at++) {
    const skipped = skippedBefore(indices, at);
    for (let offset = 0; offset < skipped; offset++) {
      const played = measures[at + offset];
      if (played === undefined) break;
      named[at + offset] = { ...played, name: `${played.number}b` };
      unplayed.push({
        name: `${played.number}a`,
        before: measures[at]?.start ?? played.start,
      });
    }
  }
  return { measures: named, unplayed };
}

/** How many of the score's measures lie unplayed between the measure heard before the given one and the given one. */
function skippedBefore(
  indices: readonly (number | undefined)[],
  at: number,
): number {
  const before = indices[at - 1];
  const index = indices[at];
  return before === undefined || index === undefined
    ? 0
    : Math.max(0, index - before - 1);
}

/** The index of the score's measure that the measure's first step is written in, if any step falls in the measure. */
function scoreMeasureOf(
  measure: MeasurePlace,
  steps: readonly Step[],
): number | undefined {
  return steps.find(
    (step) =>
      step.timestamp >= measure.start - TOLERANCE &&
      step.timestamp < measure.start + measure.length - TOLERANCE,
  )?.measureIndex;
}

/** Times are multiples of small note values, so anything closer than this is the same time. */
const TOLERANCE = 1 / 1024;
