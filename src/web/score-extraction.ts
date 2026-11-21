import { OpenSheetMusicDisplay } from "opensheetmusicdisplay";
import type { ExtractedScore } from "#state/effects/scoreEffects.ts";
import type { PianoParts } from "#web/piano-staves.ts";
import { extractMeasures } from "#web/score-measures.ts";
import { extractSteps, firstStaffIndexOf } from "#web/score-steps.ts";

/**
 * Loads a MusicXML document in a hidden container and lists its steps and written measures.
 * It needs a DOM to parse the document, but never draws the score.
 * The piano is found among the score's parts unless `parts` says that every part is the piano's.
 */
export async function extractFromXml(
  xml: string,
  parts: PianoParts = "PianoOnly",
): Promise<ExtractedScore> {
  const container = document.createElement("div");
  const osmd = new OpenSheetMusicDisplay(container, {
    autoResize: false,
    backend: "svg",
  });
  await osmd.load(xml);
  return {
    steps: extractSteps(osmd, parts),
    measures: extractMeasures(osmd.Sheet, firstStaffIndexOf(osmd.Sheet)),
  };
}
