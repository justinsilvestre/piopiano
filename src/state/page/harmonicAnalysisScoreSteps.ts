/** Where the score drawn on the screen writes each event of the analysis, for an analysis whose events are not the score's steps one for one. */
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";

/** The index of the score's step at which the event is written: its own index, unless the analysis says otherwise. */
export function scoreStepOf(analysis: Analysis, eventIndex: number): number {
  return analysis.scoreSteps?.[eventIndex] ?? eventIndex;
}
