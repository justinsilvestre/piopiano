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
 * Pieces the user added go before built-in pieces still waiting, so that a new piece is not held up by them,
 * and each built-in piece waits until the page is idle, so that the user's own input is handled in between.
 */
export function createAnalysisBridge(emit: Emit): Bridge {
  const waiting: Request[] = [];
  let working = false;
  const work = async () => {
    working = true;
    for (let next = takeNext(waiting); next; next = takeNext(waiting)) {
      if (next.score.kind === "builtIn") await whenIdle();
      await answer(next, emit);
    }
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

/** The longest a built-in piece waits for the page to become idle, in milliseconds. */
const IDLE_WAIT_MS = 2000;

function whenIdle(): Promise<void> {
  return new Promise((resolve) =>
    "requestIdleCallback" in window
      ? requestIdleCallback(() => resolve(), { timeout: IDLE_WAIT_MS })
      : setTimeout(resolve, 0),
  );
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
