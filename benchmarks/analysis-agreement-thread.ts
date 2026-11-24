/**
 * Runs on its own thread: measures one piece of the reference set at a time, so that several are measured at once.
 * It receives `{ name, kind, extraction, experts, ends, measures, engineOutput }`, with the score's extraction as JSON text,
 * and answers `{ answer: { result, report, seconds } }` or `{ error }`.
 * Where `engineOutput` asks, the engine's snapshots are saved to a folder once the piece is analysed, or read from it instead of running the engine.
 */
import { parentPort } from "node:worker_threads";
import { analyse } from "#state/harmonicAnalysis/engine/engine.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  extractedMeasures,
  extractedSteps,
} from "../scripts/extracted-score.ts";
import { isPrepared, screenLinkOf } from "./references/screen-passage.ts";
import {
  type PieceJob,
  type PreparedPiece,
  preparedPiece,
  scoredPiece,
} from "./runs/piece-agreement.ts";
import { pieceReport } from "./runs/piece-agreement-report.ts";
import {
  loadedPiece,
  type SavedLabel,
  savePiece,
} from "./runs/saved-engine-output.ts";

/** Where the engine's snapshots come from: the engine, saving them to the folder if one is given, or the folder they were saved to. */
export type EngineOutput =
  | Readonly<{ kind: "Analyse"; savedTo: SavedTo | undefined }>
  | Readonly<{ kind: "Load"; folder: string }>;

type SavedTo = Readonly<{ folder: string; engine: SavedLabel["engine"] }>;

/** A piece to measure, as the runner sends it. */
export type PieceRequest = Readonly<{
  name: string;
  kind: string;
  extraction: string;
  experts: PieceJob["experts"];
  ends: PieceJob["ends"];
  measures: number | undefined;
  engineOutput: EngineOutput;
}>;

parentPort?.on("message", (request: PieceRequest) => {
  try {
    parentPort?.postMessage({ answer: answerTo(request) });
  } catch (error) {
    parentPort?.postMessage({ error: String(error) });
  }
});

function answerTo({
  name,
  kind,
  extraction,
  engineOutput,
  ...rest
}: PieceRequest) {
  const { steps, measures } = JSON.parse(extraction);
  const started = performance.now();
  const job = {
    ...rest,
    score: {
      steps: extractedSteps().parse(steps),
      measures: extractedMeasures().parse(measures),
    },
  };
  const prepared = preparedPiece(job);
  const measured = scoredPiece(
    job,
    prepared,
    snapshotsOf(name, prepared, { engineOutput, measures: job.measures }),
  );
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

function snapshotsOf(
  piece: string,
  { passage }: PreparedPiece,
  { engineOutput, measures }: Pick<PieceRequest, "engineOutput" | "measures">,
) {
  if (engineOutput.kind === "Load") {
    const loaded = loadedPiece(engineOutput.folder, piece);
    // An engine that hears the end of the passage gives one snapshot more than the passage has steps; an older one gives one per step.
    const steps = passage.steps.length;
    if (loaded.length !== steps && loaded.length !== steps + 1)
      throw new Error(
        `the saved output has ${loaded.length} snapshots, but the passage has ${steps} events`,
      );
    return loaded;
  }
  const snapshots = analyse(observe(passage.steps));
  const { savedTo } = engineOutput;
  if (savedTo !== undefined)
    savePiece(
      savedTo.folder,
      {
        piece,
        engine: savedTo.engine,
        measures,
        events: snapshots.length,
      },
      snapshots,
    );
  return snapshots;
}
