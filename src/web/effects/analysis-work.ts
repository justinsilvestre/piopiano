/**
 * Reads a piece's score for the analysis screen and has a worker work out its analysis, so that the page stays usable meanwhile.
 * What the worker sends is kept in a record that only grows, and the analysis so far is reported now and then.
 */
import type {
  AnalysisListener,
  AnalysisPassageEffects,
} from "#state/effects/analysisPassageEffects.ts";
import {
  passageRecordOf,
  recordedAnalysisOf,
} from "#state/harmonicAnalysis/preparedPassage.ts";
import type { EventDelta } from "#state/harmonicAnalysis/record/analysisDelta.ts";
import { deltaReceived } from "#state/harmonicAnalysis/record/analysisDeltaTransfer.ts";
import type {
  AnalysisReport,
  AnalysisRequest,
} from "#web/effects/analysis-worker.ts";
import { readScore } from "#web/effects/built-in.ts";
import { extractFromXml } from "#web/score-extraction.ts";

/** The shortest time between two reports of the analysis so far, in milliseconds, since the page draws itself again at each. */
const REPORT_MS = 1000;

export function createAnalysisWork(): Omit<
  AnalysisPassageEffects,
  "loadAnalysisPassage"
> {
  let current: Worker | undefined;
  const stop = () => {
    current?.terminate();
    current = undefined;
  };
  return {
    readAnalysisScore: async (score) => {
      const musicXml = await readScore(score);
      return { musicXml, ...(await extractFromXml(musicXml)) };
    },
    analysePassage: (passage, listener) => {
      stop();
      current = new Worker(new URL("./analysis-worker.ts", import.meta.url), {
        type: "module",
      });
      const failed = (error: Error) => {
        stop();
        console.error("Could not work out the harmonic analysis:", error);
        listener.failed(error);
      };
      current.onmessage = reportsTo(passage, listener, failed, stop);
      current.onerror = (event) => failed(new Error(event.message));
      current.postMessage({
        steps: passage.steps,
      } satisfies AnalysisRequest);
    },
    stopAnalysis: stop,
  };
}

/** Keeps what the worker sends in a record of the passage's analysis and tells the listener of it. */
function reportsTo(
  passage: Parameters<AnalysisPassageEffects["analysePassage"]>[0],
  listener: AnalysisListener,
  failed: (error: Error) => void,
  stop: () => void,
): (message: MessageEvent<AnalysisReport>) => void {
  const started = performance.now();
  const record = passageRecordOf(passage);
  const strings = new Map<string, string>();
  let reportedAt = Number.NEGATIVE_INFINITY;
  return ({ data }) => {
    if (data.kind === "Failed") {
      failed(new Error(data.message));
      return;
    }
    if (data.kind === "Finished") {
      stop();
      const seconds = (performance.now() - started) / 1000;
      listener.finished(recordedAnalysisOf(passage, record), seconds);
      return;
    }
    for (const delta of deltaReceived<readonly EventDelta[]>(
      data.deltas,
      strings,
    ))
      record.append(delta);
    if (performance.now() - reportedAt < REPORT_MS) return;
    reportedAt = performance.now();
    listener.progressed(recordedAnalysisOf(passage, record));
  };
}
