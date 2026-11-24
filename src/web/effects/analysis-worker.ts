/**
 * Works out the analysis of a passage away from the page, so that a long event of the engine never holds up the page.
 * It is sent the passage's steps once, and sends back what each event added to the analysis, a batch at a time.
 */

import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { analysisDeltasOf } from "#state/harmonicAnalysis/engine/output/analysisDeltas.ts";
import type { EventDelta } from "#state/harmonicAnalysis/record/analysisDelta.ts";
import { deltaToSend } from "#state/harmonicAnalysis/record/analysisDeltaTransfer.ts";
import type { Step } from "#state/score/step.ts";

/** What the worker is sent: the steps of the passage to analyse. */
export type AnalysisRequest = Readonly<{ steps: readonly Step[] }>;

/** What the worker sends back: the events added since its last message, readied by `deltaToSend`, the end of the work, or why it failed. */
export type AnalysisReport =
  | Readonly<{ kind: "Events"; deltas: unknown }>
  | Readonly<{ kind: "Finished" }>
  | Readonly<{ kind: "Failed"; message: string }>;

/** How long the worker gathers events before sending them, in milliseconds. */
const BATCH_MS = 250;

self.onmessage = (message: MessageEvent<AnalysisRequest>) => {
  try {
    analyse(message.data.steps);
    report({ kind: "Finished" });
  } catch (error) {
    report({
      kind: "Failed",
      message: error instanceof Error ? error.message : String(error),
    });
  }
};

function analyse(steps: readonly Step[]): void {
  let batch: EventDelta[] = [];
  let sendsAt = performance.now() + BATCH_MS;
  for (const delta of analysisDeltasOf(observe(steps))) {
    batch.push(delta);
    if (performance.now() < sendsAt) continue;
    report({ kind: "Events", deltas: deltaToSend(batch) });
    batch = [];
    sendsAt = performance.now() + BATCH_MS;
  }
  if (batch.length > 0) report({ kind: "Events", deltas: deltaToSend(batch) });
}

function report(message: AnalysisReport): void {
  self.postMessage(message);
}
