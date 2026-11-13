/**
 * Runs on its own thread: analyses pieces for sight-reading with the app's own modules, so that the built-in pieces
 * can ship already analysed. It answers each request with `{ answer }` or `{ error }`. The requests are tagged:
 *
 * - `{ tag: "versions" }` answers `{ analyser, index }`: the version of the candidates, and the version of a piece's index.
 * - `{ tag: "analyse", pieceId, steps, measures }`, as the score extraction gives them, answers the piece's analysis.
 * - `{ tag: "index", analysis }` answers the index of an analysis.
 */
import { parentPort } from "node:worker_threads";
import { z } from "zod";
import type { Json } from "#core/json.ts";
import { parse } from "#core/schema.ts";
import type { Measure } from "#state/score/measure.ts";
import type { Step } from "#state/score/step.ts";
import * as Analysis from "#state/sightReading/analysis.ts";
import * as PieceIndex from "#state/sightReading/pieceIndex.ts";
import { extractedList } from "./extracted-score.ts";

parentPort?.on("message", (request: unknown) => {
  const parsed = typeof request === "string" ? JSON.parse(request) : request;
  const decoded = parse(requestSchema, parsed);
  if (!decoded.ok) return parentPort?.postMessage({ error: decoded.error });
  try {
    parentPort?.postMessage({ answer: decoded.value() });
  } catch (error) {
    parentPort?.postMessage({ error: String(error) });
  }
});

const requestSchema = z.discriminatedUnion("tag", [
  z.object({ tag: z.literal("versions") }).transform(
    () => (): Json => ({
      analyser: Analysis.version,
      index: PieceIndex.version,
    }),
  ),
  z
    .object({
      tag: z.literal("analyse"),
      pieceId: z.string(),
      measures: extractedList<Measure>(),
      steps: extractedList<Step>(),
    })
    .transform(
      ({ pieceId, measures, steps }) =>
        (): Json =>
          Analysis.encode(Analysis.analyse(pieceId, measures, steps)),
    ),
  z.object({ tag: z.literal("index"), analysis: Analysis.schema }).transform(
    ({ analysis }) =>
      (): Json =>
        PieceIndex.encode(PieceIndex.ofAnalysis(analysis)),
  ),
]);
