/** Which way of hearing the whole passage the analysis page follows. */
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import {
  type Interpretation,
  interpretationsAt,
} from "#state/harmonicAnalysis/interpretation.ts";

/**
 * The interpretation the page follows at the given event: the most likely one that takes the chosen hypothesis,
 * or the most likely one of all when no hypothesis is chosen or none takes it.
 */
export function interpretationFollowed(
  analysis: Analysis,
  eventIndex: number,
  chosenId: string | undefined,
): Interpretation | undefined {
  const all = interpretationsAt(analysis, eventIndex);
  const mostLikely = all[0];
  if (chosenId === undefined) return mostLikely;
  return all.find((each) => each.memberIds.has(chosenId)) ?? mostLikely;
}
