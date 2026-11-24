/** Where the score drawn on the screen writes each event of the analysis, for an analysis whose events are not the score's steps one for one. */
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import { isEndOf } from "#state/harmonicAnalysis/analysisEnd.ts";

/**
 * The index of the score's step at which the event is written: its own index, unless the analysis says otherwise.
 * The end of the music has no step of its own, and is written where the last note is.
 */
export function scoreStepOf(analysis: Analysis, eventIndex: number): number {
  const event = isEndOf(analysis, eventIndex) ? eventIndex - 1 : eventIndex;
  return analysis.scoreSteps?.[event] ?? event;
}
