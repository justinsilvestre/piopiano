/**
 * A passage prepared for the analysis screen by `scripts/harmonic-analysis-passage.ts`, for development: the notes in the order the score is written,
 * where each is drawn on the score, the score itself, the measures, and each expert's labels, and the analysis the engine works out from it.
 */
import { z } from "zod";
import { finished, type Steps } from "#core/steps.ts";
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import {
  type Snapshot,
  snapshotsOf,
} from "#state/harmonicAnalysis/engine/engine.ts";
import { toAnalysisInSteps } from "#state/harmonicAnalysis/engine/toAnalysis.ts";
import {
  type Observations,
  observe,
} from "#state/harmonicAnalysis/observations/observations.ts";
import type { Step } from "#state/score/step.ts";

const labelSchema = z.object({
  numeral: z.string(),
  key: z.string(),
  measure: z.number(),
  beat: z.number(),
  start: z.number(),
  end: z.number(),
});

/**
 * The prepared passage as the script writes it. The steps are the app's own extraction, written out by the script, and are not checked here.
 * `scoreSteps` gives, for each step, the step of the score drawn on the screen that it is.
 */
export const preparedPassageSchema = z.object({
  name: z.string(),
  title: z.string(),
  composer: z.string(),
  excerpt: z.string(),
  musicXml: z.string(),
  steps: z.array(z.unknown()).transform((steps) => steps as Step[]),
  scoreSteps: z.array(z.int()),
  measures: z.array(
    z.object({ number: z.int(), start: z.number(), length: z.number() }),
  ),
  experts: z.array(
    z.object({ name: z.string(), labels: z.array(labelSchema) }),
  ),
});

export type PreparedPassage = z.infer<typeof preparedPassageSchema>;

/** How far the analysis has come: how many events have been heard, and, now and then, the analysis of the events heard so far. */
export type Progress = Readonly<{ heard: number; soFar: Analysis | undefined }>;

/**
 * How much longer the music heard must have grown before the analysis so far is worked out again.
 * Working it out takes longer the more has been heard, so growing by half each time keeps the extra work to a fraction of the whole.
 */
const GROWTH_BEFORE_SHOWING = 1.5;

/** The analysis of the passage, as the engine works it out, with where each event is drawn, the measures, and the experts' labels. */
export function analysisOfPrepared(passage: PreparedPassage): Analysis {
  return finished(analysisInSteps(passage));
}

/**
 * The same analysis worked out in small steps, so that a long passage can be analysed in turns between other work.
 * At the end of a measure it now and then works out the analysis so far, so that the music already heard can be shown meanwhile.
 */
export function* analysisInSteps(
  passage: PreparedPassage,
): Steps<Analysis, Progress> {
  const observations = observe(passage.steps);
  const snapshots: Snapshot[] = [];
  let shownUpTo = 0;
  for (const snapshot of snapshotsOf(observations)) {
    snapshots.push(snapshot);
    const heard = snapshots.length;
    yield { heard, soFar: undefined };
    if (isWorthShowing(passage, heard, shownUpTo)) {
      const soFar = yield* paced(
        heard,
        analysisOf(passage, observations, [...snapshots]),
      );
      shownUpTo = heard;
      yield { heard, soFar };
    }
  }
  return yield* paced(
    snapshots.length,
    analysisOf(passage, observations, snapshots),
  );
}

/** Whether the analysis so far is to be worked out after the given number of events: at the end of a measure before the last, once enough more has been heard. */
function isWorthShowing(
  passage: PreparedPassage,
  heard: number,
  shownUpTo: number,
): boolean {
  const last = passage.steps[heard - 1];
  const next = passage.steps[heard];
  return (
    next !== undefined &&
    next.measureIndex !== last?.measureIndex &&
    heard >= shownUpTo * GROWTH_BEFORE_SHOWING
  );
}

/** The steps of other work, each told as progress at the number of events heard. */
function* paced<T>(heard: number, steps: Steps<T>): Steps<T, Progress> {
  for (;;) {
    const next = steps.next();
    if (next.done === true) return next.value;
    yield { heard, soFar: undefined };
  }
}

function* analysisOf(
  passage: PreparedPassage,
  observations: Observations,
  snapshots: readonly Snapshot[],
): Steps<Analysis> {
  const analysis = yield* toAnalysisInSteps(passage, observations, snapshots);
  return {
    ...analysis,
    firstMeasureNumber:
      passage.measures[0]?.number ?? analysis.firstMeasureNumber,
    measures: passage.measures,
    scoreSteps: passage.scoreSteps,
    experts: passage.experts,
  };
}
