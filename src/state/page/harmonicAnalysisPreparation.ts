/** Working out ahead of time what the analysis page shows at an event, so that stepping to it is quick. */
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import { readingsAt } from "#state/harmonicAnalysis/reading.ts";
import { changeGroups } from "#state/page/harmonicAnalysisDetails.ts";

/** Works out the readings and the changes at the event, which are kept once worked out, if the passage has the event. */
export function prepareEvent(analysis: Analysis, eventIndex: number): void {
  if (eventIndex < 0 || eventIndex >= analysis.events.length) return;
  readingsAt(analysis, eventIndex);
  changeGroups(analysis, eventIndex);
}
