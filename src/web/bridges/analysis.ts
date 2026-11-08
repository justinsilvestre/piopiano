import { OpenSheetMusicDisplay } from "opensheetmusicdisplay";
import type { Bridge, Emit, Incoming, Outgoing } from "../protocol";
import { extractMeasures } from "../score-measures";
import { extractSteps, firstStaffIndexOf } from "../score-steps";

type Extraction = Extract<Incoming, { tag: "score/extracted" }>;
type Request = Extract<Outgoing, { tag: "score/extract" }>;

/**
 * Extracts the step model and written measures of pieces without showing them.
 * Requests are processed one at a time, so that adding many pieces does not parse them all at once.
 */
export function createAnalysisBridge(emit: Emit): Bridge {
  let queue: Promise<void> = Promise.resolve();
  return {
    handle(message: Outgoing) {
      if (message.tag !== "score/extract") return false;
      queue = queue.then(() => answer(message, emit));
      return true;
    },
  };
}

/** Loads a MusicXML document in a hidden container and lists its steps and measures. */
export async function extractFromXml(
  xml: string,
): Promise<Pick<Extraction, "steps" | "measures">> {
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

async function answer(request: Request, emit: Emit) {
  try {
    const extracted = await extractFromXml(request.musicXml);
    emit({ tag: "score/extracted", pieceId: request.pieceId, ...extracted });
  } catch (error) {
    emit({
      tag: "score/extractFailed",
      pieceId: request.pieceId,
      reason: error instanceof Error ? error.message : String(error),
    });
  }
}
