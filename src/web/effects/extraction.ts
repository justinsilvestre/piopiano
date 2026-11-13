import type {
  ExtractedScore,
  ScoreEffects,
  ScoreSource,
} from "#state/effects/scoreEffects.ts";
import { readScore } from "#web/effects/built-in.ts";
import { extractFromXml } from "#web/score-extraction.ts";

/** A score waiting to be extracted, with the functions that settle its answer. */
type Request = {
  score: ScoreSource;
  resolve: (extracted: ExtractedScore) => void;
  reject: (error: unknown) => void;
};

/**
 * Extracts the step model and written measures of pieces without showing them.
 * Requests are processed one at a time, so that adding many pieces does not parse them all at once.
 * Pieces the user added go before built-in pieces still waiting, so that a new piece is not held up by them,
 * and each built-in piece waits until the page is idle, so that the user's own input is handled in between.
 */
export function createExtractionEffects(): Pick<ScoreEffects, "extractScore"> {
  const waiting: Request[] = [];
  let working = false;
  const work = async () => {
    working = true;
    for (let next = takeNext(waiting); next; next = takeNext(waiting)) {
      if (next.score.kind === "BuiltInFile") await whenIdle();
      await answer(next);
    }
    working = false;
  };
  return {
    extractScore: (score) =>
      new Promise((resolve, reject) => {
        waiting.push({ score, resolve, reject });
        if (!working) void work();
      }),
  };
}

/** Removes and returns the first waiting request for a piece the user added, or else the first request. */
export function takeNext<R extends Pick<Request, "score">>(
  waiting: R[],
): R | undefined {
  const own = waiting.findIndex((request) => request.score.kind === "Text");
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

async function answer(request: Request) {
  try {
    request.resolve(await extractFromXml(await readScore(request.score)));
  } catch (error) {
    console.warn("Could not analyse a piece:", error);
    request.reject(error);
  }
}
