/** Which way of hearing the whole passage the analysis page follows. */
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import {
  type Interpretation,
  interpretationsAt,
  mostLikelyInterpretationAt,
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
  const mostLikely = mostLikelyInterpretationAt(analysis, eventIndex);
  if (chosenId === undefined || mostLikely?.memberIds.has(chosenId))
    return mostLikely;
  const all = interpretationsAt(analysis, eventIndex);
  return all.find((each) => each.memberIds.has(chosenId)) ?? mostLikely;
}
