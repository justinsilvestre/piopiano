/**
 * The analysis of a piece from its notes: one event for each step of the music as written, taking every written measure once,
 * in the order of the score, whatever repeats it has. Time then runs one way and every event has one place in the score.
 * What an event changes comes from a set of rules that hears the steps one at a time.
 */
import type {
  Analysis,
  Hypothesis,
  Revision,
} from "#state/harmonicAnalysis/analysis.ts";
import { heardAt } from "#state/harmonicAnalysis/heard.ts";
import type { TimedMeasure } from "#state/harmonicAnalysis/position.ts";
import * as Measure from "#state/score/measure.ts";
import type { Step } from "#state/score/step.ts";

/**
 * How an analysis is worked out from the notes. The rules hear one step at a time and never see a later one:
 * whatever they need of the music so far they carry in their memory from one step to the next.
 */
export type Rules<Memory> = Readonly<{
  start: Memory;
  hear: (memory: Memory, step: Step) => Heard<Memory>;
}>;

/** What the rules make of a step: the hypotheses it proposes for the first time, and its revisions. */
export type Heard<Memory> = Readonly<{
  memory: Memory;
  proposed: readonly Hypothesis[];
  revisions: readonly Revision[];
}>;

/** Rules that make nothing of the notes, which leaves an analysis with its events and no readings. */
export const noRules: Rules<undefined> = {
  start: undefined,
  hear: () => ({ memory: undefined, proposed: [], revisions: [] }),
};

type Score = Readonly<{
  /** The steps in the order they are performed, repeats included. */
  steps: readonly Step[];
  measures: readonly Measure.Measure[];
}>;

export function analysisOfScore<Memory = undefined>(
  score: Score,
  rules: Rules<Memory> = noRules as unknown as Rules<Memory>,
): Analysis {
  const hypotheses: Hypothesis[] = [];
  let memory = rules.start;
  const events = writtenSteps(score.steps).map((step) => {
    const heard = rules.hear(memory, step);
    memory = heard.memory;
    hypotheses.push(...heard.proposed);
    return {
      onset: step.timestamp,
      heard: heardAt(step),
      revisions: heard.revisions,
    };
  });
  const last = score.measures.at(-1);
  return {
    measures: timedMeasures(score.measures),
    length: last === undefined ? 0 : last.start + last.length,
    events,
    hypotheses,
  };
}

/**
 * The steps of the music as written: those of the first time through each measure, in the order of the score.
 * A measure that is never performed has none.
 */
export function writtenSteps(steps: readonly Step[]): readonly Step[] {
  const firstTimes = new Map<number, Step[]>();
  let current: Step[] | undefined;
  steps.forEach((step, position) => {
    const isSameVisit = steps[position - 1]?.measureIndex === step.measureIndex;
    if (!isSameVisit) {
      current = firstTimes.has(step.measureIndex) ? undefined : [];
      if (current) firstTimes.set(step.measureIndex, current);
    }
    current?.push(step);
  });
  return [...firstTimes.entries()]
    .sort(([a], [b]) => a - b)
    .flatMap(([, visit]) => visit);
}

/** The measures as the analysis names times by them. */
export function timedMeasures(
  measures: readonly Measure.Measure[],
): readonly TimedMeasure[] {
  return measures.map((measure, position) => ({
    number: measure.number,
    start: measure.start,
    length: measure.length,
    beatLength: Measure.beatLength(measure),
    countedFrom: completesAMeasure(measure, measures[position - 1])
      ? Measure.nominalLength(measure) - measure.length
      : 0,
  }));
}

/**
 * Whether a short measure holds the last beats of a full one rather than the first:
 * a pickup at the start of the piece, or the second part of a measure split in two, as at a repeat sign.
 */
function completesAMeasure(
  measure: Measure.Measure,
  before: Measure.Measure | undefined,
): boolean {
  if (!Measure.isPickup(measure)) return false;
  if (before === undefined) return true;
  const fillsUp =
    Math.abs(before.length + measure.length - Measure.nominalLength(measure)) <
    1.0e-6;
  return fillsUp && before.ending === measure.ending;
}
