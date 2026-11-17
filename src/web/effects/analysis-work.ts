/** Reads a piece's score for the analysis screen and works out the analysis in short turns, so that the page stays usable meanwhile. */
import type {
  AnalysisListener,
  AnalysisPassageEffects,
} from "#state/effects/analysisPassageEffects.ts";
import { analysisInSteps } from "#state/harmonicAnalysis/preparedPassage.ts";
import { readScore } from "#web/effects/built-in.ts";
import { extractFromXml } from "#web/score-extraction.ts";

/** How long one turn of the analysis may run before the page gets its turn, in milliseconds. */
const TURN_MS = 30;

/** Whether the analysis under way has been told to stop. */
type Run = { isStopped: boolean };

export function createAnalysisWork(): Omit<
  AnalysisPassageEffects,
  "loadAnalysisPassage"
> {
  let current: Run | undefined;
  const stop = () => {
    if (current !== undefined) current.isStopped = true;
    current = undefined;
  };
  return {
    readAnalysisScore: async (score) => {
      const musicXml = await readScore(score);
      return { musicXml, ...(await extractFromXml(musicXml)) };
    },
    analysePassage: (passage, listener) => {
      stop();
      const run = { isStopped: false };
      current = run;
      void inTurns(analysisInSteps(passage), run, listener);
    },
    stopAnalysis: stop,
  };
}

/** Runs the steps to their end, letting the page handle its events between turns, until the run is stopped. */
async function inTurns(
  steps: ReturnType<typeof analysisInSteps>,
  run: Run,
  listener: AnalysisListener,
): Promise<void> {
  const started = performance.now();
  try {
    while (!run.isStopped) {
      const turnEnds = performance.now() + TURN_MS;
      for (;;) {
        const next = steps.next();
        if (next.done === true) {
          listener.finished(next.value, (performance.now() - started) / 1000);
          return;
        }
        if (next.value.soFar !== undefined)
          listener.progressed(next.value.soFar);
        if (performance.now() > turnEnds) break;
      }
      await nextTask();
    }
  } catch (error) {
    console.error("Could not work out the harmonic analysis:", error);
    listener.failed(error);
  }
}

/**
 * Waits until the page has handled the events waiting for it. A message is used rather than a timer,
 * since browsers slow timers down in a tab that is out of view, which would all but stop the analysis there.
 */
function nextTask(): Promise<void> {
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => resolve();
    channel.port2.postMessage(undefined);
  });
}
