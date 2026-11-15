/** The textural reduction shown on the analysis screen. */
import { heardUntil } from "#state/harmonicAnalysis/belief.ts";
import { reductionOf } from "#state/harmonicAnalysis/reduction.ts";
import { reductionXml } from "#state/harmonicAnalysis/reductionXml.ts";
import { analysisOf, type Model } from "#state/page/harmonicAnalysis.ts";
import { interpretationFollowed } from "#state/page/harmonicAnalysisInterpretations.ts";

/**
 * The MusicXML of the reduction of the music heard up to the cursor, as the way of hearing it that is highlighted hears it,
 * or the most likely one when every reading is shown. None for an analysis worked out without its notes, as one written by hand is.
 */
export function reductionShown(model: Model): string | undefined {
  const analysis = analysisOf(model);
  if (analysis.notes === undefined) return undefined;
  const interpretation = interpretationFollowed(
    analysis,
    model.eventIndex,
    model.heardAs,
  );
  if (interpretation === undefined) return undefined;
  return reductionXml(
    analysis,
    reductionOf(analysis, model.eventIndex, interpretation.memberIds),
    heardUntil(analysis, model.eventIndex),
  );
}
