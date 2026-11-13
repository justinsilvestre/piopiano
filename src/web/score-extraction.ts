import { OpenSheetMusicDisplay } from "opensheetmusicdisplay";
import { extractMeasures, type WrittenMeasure } from "#web/score-measures.ts";
import {
  extractSteps,
  firstStaffIndexOf,
  type Step,
} from "#web/score-steps.ts";

/**
 * Loads a MusicXML document in a hidden container and lists its steps and written measures.
 * It needs a DOM to parse the document, but never draws the score.
 */
export async function extractFromXml(
  xml: string,
): Promise<{ steps: Step[]; measures: WrittenMeasure[] }> {
  const container = document.createElement("div");
  const osmd = new OpenSheetMusicDisplay(container, {
    autoResize: false,
    backend: "svg",
  });
  await osmd.load(xml);
  return {
    steps: extractSteps(osmd),
    measures: extractMeasures(osmd.Sheet, firstStaffIndexOf(osmd.Sheet)),
  };
}
