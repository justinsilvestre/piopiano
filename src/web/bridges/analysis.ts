import { OpenSheetMusicDisplay } from "opensheetmusicdisplay";
import type { Bridge, Emit, Incoming, Outgoing } from "../protocol";
import { extractMeasures } from "../score-measures";
import { extractSteps, firstStaffIndexOf } from "../score-steps";
import { readScore } from "./built-in";

type Extraction = Extract<Incoming, { tag: "score/extracted" }>;
type Request = Extract<Outgoing, { tag: "score/extract" }>;

/**
 * Extracts the step model and written measures of pieces without showing them.
 * Requests are processed one at a time, so that adding many pieces does not parse them all at once.
 * Pieces the user added go before built-in pieces still waiting, so that a new piece is not held up by them.
 */
export function createAnalysisBridge(emit: Emit): Bridge {
  const waiting: Request[] = [];
  let working = false;
  const work = async () => {
    working = true;
    for (let next = takeNext(waiting); next; next = takeNext(waiting))
      await answer(next, emit);
    working = false;
  };
  return {
    handle(message: Outgoing) {
      if (message.tag !== "score/extract") return false;
      waiting.push(message);
      if (!working) void work();
      return true;
    },
  };
}

/** Removes and returns the first waiting request for a piece the user added, or else the first request. */
export function takeNext(waiting: Request[]): Request | undefined {
  const own = waiting.findIndex((request) => request.score.kind === "text");
  return waiting.splice(own === -1 ? 0 : own, 1)[0];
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
    const extracted = await extractFromXml(await readScore(request.score));
    emit({ tag: "score/extracted", pieceId: request.pieceId, ...extracted });
  } catch (error) {
    console.warn(`Could not analyse piece ${request.pieceId}:`, error);
    emit({
      tag: "score/extractFailed",
      pieceId: request.pieceId,
      reason: error instanceof Error ? error.message : String(error),
    });
  }
}
