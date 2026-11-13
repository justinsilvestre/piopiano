/**
 * Runs on its own thread: works out what the app would show for a piece's key and suggested sections,
 * so that both can be measured against reference scores outside the app.
 *
 * It receives `{ steps, measures }`, as the score extraction gives them, and answers each with `{ answer }` or `{ error }`.
 * The answer holds the name of the piece's key, or null when the app finds none, and the position of the first measure
 * of each suggested section.
 */
import { parentPort } from "node:worker_threads";
import * as D from "#core/decode.ts";
import * as Key from "#state/score/key.ts";
import * as KeyFinding from "#state/score/keyFinding.ts";
import * as Measure from "#state/score/measure.ts";
import * as Step from "#state/score/step.ts";
import * as Suggestions from "#state/score/suggestions.ts";

const requestDecoder = D.combine({
  measures: D.field("measures", Measure.listDecoder),
  steps: D.field("steps", Step.listDecoder),
});

parentPort?.on("message", (request: unknown) => {
  const parsed = typeof request === "string" ? JSON.parse(request) : request;
  const decoded = D.decodeValue(requestDecoder, parsed);
  if (!decoded.ok) return parentPort?.postMessage({ error: decoded.error });
  try {
    const { measures, steps } = decoded.value;
    const key = KeyFinding.ofPiece(steps);
    parentPort?.postMessage({
      answer: {
        key: key === undefined ? null : Key.name(key),
        sectionStarts: Suggestions.suggest(measures, steps).map(
          (suggestion) => suggestion.first,
        ),
      },
    });
  } catch (error) {
    parentPort?.postMessage({ error: String(error) });
  }
});
