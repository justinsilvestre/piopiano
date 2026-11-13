/**
 * Runs on its own thread: analyses pieces for sight-reading with the app's own modules, so that the built-in pieces
 * can ship already analysed. It answers each request with `{ answer }` or `{ error }`. The requests are tagged:
 *
 * - `{ tag: "versions" }` answers `{ analyser, index }`: the version of the candidates, and the version of a piece's index.
 * - `{ tag: "analyse", pieceId, steps, measures }`, as the score extraction gives them, answers the piece's analysis.
 * - `{ tag: "index", analysis }` answers the index of an analysis.
 */
import { parentPort } from "node:worker_threads";
import type { Decoder } from "#core/decode.ts";
import * as D from "#core/decode.ts";
import type { Json } from "#core/json.ts";
import * as Measure from "#state/score/measure.ts";
import * as Step from "#state/score/step.ts";
import * as Analysis from "#state/sightReading/analysis.ts";
import * as PieceIndex from "#state/sightReading/pieceIndex.ts";

parentPort?.on("message", (request: unknown) => {
  const parsed = typeof request === "string" ? JSON.parse(request) : request;
  const decoded = D.decodeValue(requestDecoder, parsed);
  if (!decoded.ok) return parentPort?.postMessage({ error: decoded.error });
  try {
    parentPort?.postMessage({ answer: decoded.value() });
  } catch (error) {
    parentPort?.postMessage({ error: String(error) });
  }
});

const requestDecoder: Decoder<() => Json> = D.andThen(
  (tag: string): Decoder<() => Json> => {
    switch (tag) {
      case "versions":
        return D.succeed(() => ({
          analyser: Analysis.version,
          index: PieceIndex.version,
        }));
      case "analyse":
        return D.map(
          (inputs: Inputs) => () =>
            Analysis.encode(
              Analysis.analyse(inputs.pieceId, inputs.measures, inputs.steps),
            ),
          D.combine({
            pieceId: D.field("pieceId", D.string),
            measures: D.field("measures", Measure.listDecoder),
            steps: D.field("steps", Step.listDecoder),
          }),
        );
      case "index":
        return D.map(
          (analysis: Analysis.Analysis) => () =>
            PieceIndex.encode(PieceIndex.ofAnalysis(analysis)),
          D.field("analysis", Analysis.decoder),
        );
      default:
        return D.fail(`Unknown request: ${tag}`);
    }
  },
  D.field("tag", D.string),
);

type Inputs = {
  pieceId: string;
  measures: readonly Measure.Measure[];
  steps: readonly Step.Step[];
};
