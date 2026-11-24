/** Working out ahead of time what the analysis page shows at an event, so that stepping to it is quick. */
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import { mostLikelyInterpretationAt } from "#state/harmonicAnalysis/interpretation.ts";
import { changeList } from "#state/page/harmonicAnalysis/changes.ts";

/** Works out the most likely interpretation and the changes at the event, which are kept once worked out, if the passage has the event. */
export function prepareEvent(analysis: Analysis, eventIndex: number): void {
  if (eventIndex < 0 || eventIndex >= analysis.events.length) return;
  mostLikelyInterpretationAt(analysis, eventIndex);
  changeList(analysis, eventIndex);
}
