/**
 * Runs on its own thread: measures one piece of the reference set at a time, so that several are measured at once.
 * It receives `{ name, kind, extraction, experts, ends, measures }`, with the score's extraction as JSON text,
 * and answers `{ answer: { result, report, seconds } }` or `{ error }`.
 */
import { parentPort } from "node:worker_threads";
import {
  extractedMeasures,
  extractedSteps,
} from "../scripts/extracted-score.ts";
import { measurePiece, type PieceJob } from "./piece-agreement.ts";
import { pieceReport } from "./piece-agreement-report.ts";
import { isPrepared, screenLinkOf } from "./screen-passage.ts";

/** A piece to measure, as the runner sends it. */
export type PieceRequest = Readonly<{
  name: string;
  kind: string;
  extraction: string;
  experts: PieceJob["experts"];
  ends: PieceJob["ends"];
  measures: number | undefined;
}>;

parentPort?.on("message", (request: PieceRequest) => {
  try {
    parentPort?.postMessage({ answer: answerTo(request) });
  } catch (error) {
    parentPort?.postMessage({ error: String(error) });
  }
});

function answerTo({ name, kind, extraction, ...job }: PieceRequest) {
  const { steps, measures } = JSON.parse(extraction);
  const started = performance.now();
  const measured = measurePiece({
    ...job,
    score: {
      steps: extractedSteps().parse(steps),
      measures: extractedMeasures().parse(measures),
    },
  });
  const seconds = (performance.now() - started) / 1000;
  const { details: _, ...figures } = measured;
  return {
    result: { name, kind, ...figures },
    report: pieceReport(
      name,
      measured,
      screenLinkOf(name, job.measures === undefined && isPrepared(name)),
    ),
    seconds,
  };
}
