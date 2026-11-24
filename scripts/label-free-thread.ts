/**
 * Runs on its own thread: analyses one piece at a time as written, for the checks that need no expert's analysis.
 * It receives `{ id, kind, extraction, measures }`, with the score's extraction as JSON text,
 * and answers `{ answer: { result, report, seconds } }` or `{ error }`.
 */
import { parentPort } from "node:worker_threads";
import { analyse } from "#state/harmonicAnalysis/engine/engine.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  type Passage,
  passageOf,
} from "../benchmarks/references/reference-passage.ts";
import { placeOf } from "../benchmarks/references/time-place.ts";
import { extractedMeasures, extractedSteps } from "./extracted-score.ts";
import { checksReportOf } from "./harmonic-analysis-report.ts";
import type { Stretches } from "./label-free-figures.ts";
import { labelFreeFiguresOf } from "./label-free-figures.ts";
import { screenFiguresOf } from "./label-free-screen.ts";
import { screenEventsOf } from "./label-free-screen-events.ts";
import { screenPlacesOf } from "./label-free-screen-places.ts";
import type { SpreadResult } from "./label-free-summary.ts";

/** A piece to analyse, as the runner sends it. */
export type SpreadRequest = Readonly<{
  id: string;
  kind: string;
  extraction: string;
  measures: number | undefined;
}>;

parentPort?.on("message", (request: SpreadRequest) => {
  try {
    parentPort?.postMessage({ answer: answerTo(request) });
  } catch (error) {
    parentPort?.postMessage({ error: String(error) });
  }
});

function answerTo({ id, kind, extraction, measures }: SpreadRequest) {
  const passage = passageOfExtraction(extraction, measures);
  const observations = observe(passage.steps);
  const started = performance.now();
  const snapshots = analyse(observations);
  const seconds = (performance.now() - started) / 1000;
  const lengths = lengthsOf(passage);
  const figures = labelFreeFiguresOf(snapshots, lengths);
  const screen = screenFiguresOf(
    screenEventsOf(observations, snapshots),
    lengths,
  );
  const placesOf = (stretches: Stretches) =>
    stretches.starts.map((event) => placeOfEvent(passage, event));
  const result: SpreadResult = {
    id,
    kind,
    measures: passage.spans.size,
    figures,
    latePlaces: {
      chord: placesOf(figures.chord.late),
      key: placesOf(figures.key.late),
    },
    screen,
    screenPlaces: screenPlacesOf(screen, (event) =>
      placeOfEvent(passage, event),
    ),
  };
  return {
    result,
    report: checksReportOf(id, observations, snapshots),
    seconds,
  };
}

/** The score in written order, from its first measure, to its end or for the number of measures given. */
function passageOfExtraction(
  extraction: string,
  count: number | undefined,
): Passage {
  const { steps, measures } = JSON.parse(extraction);
  const score = {
    steps: extractedSteps().parse(steps),
    measures: extractedMeasures().parse(measures),
  };
  return passageOf(score, { last: undefined, count, hasMeasureZero: false });
}

/** Each event's length in whole notes, the last one's lasting to the end of the passage's last measure. */
function lengthsOf(passage: Passage): readonly number[] {
  const onsets = passage.steps.map((step) => step.timestamp);
  const end = Math.max(
    0,
    ...[...passage.spans.values()].map((span) => span.start + span.length),
  );
  return onsets.map((onset, event) =>
    Math.max(0, (onsets[event + 1] ?? end) - onset),
  );
}

/** The place of the event in the score, or "end" for the end of the music, which comes after the last step. */
function placeOfEvent(passage: Passage, event: number): string {
  const step = passage.steps[event];
  if (step === undefined) return "end";
  return placeOf(step.timestamp, passage.spans, step.beatLength);
}
