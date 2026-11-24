/**
 * A passage prepared for the analysis screen by `scripts/harmonic-analysis-passage.ts`, for development: the notes in the order the score is written,
 * where each is drawn on the score, the score itself, the measures, and each expert's labels, and the analysis the engine works out from it.
 */
import { z } from "zod";
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { analysisDeltasOf } from "#state/harmonicAnalysis/engine/output/analysisDeltas.ts";
import { measuresWithEndings } from "#state/harmonicAnalysis/measureEndings.ts";
import { analysisOfRecord } from "#state/harmonicAnalysis/record/analysisOfRecord.ts";
import { AnalysisRecord } from "#state/harmonicAnalysis/record/analysisRecord.ts";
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

/** A record of the passage's analysis, empty until the work on it adds its events (see `analysisDelta.ts`). */
export function passageRecordOf(passage: PreparedPassage): AnalysisRecord {
  return new AnalysisRecord(observe(passage.steps));
}

/** The analysis of the passage as far as the record goes, with where each event is drawn, the measures, and the experts' labels. */
export function recordedAnalysisOf(
  passage: PreparedPassage,
  record: AnalysisRecord,
): Analysis {
  const { title, composer, excerpt, musicXml } = passage;
  const { measures, unplayed } = endingsOf(passage);
  return analysisOfRecord(
    {
      title,
      composer,
      excerpt,
      musicXml,
      ...(measures[0] === undefined
        ? {}
        : { firstMeasureNumber: measures[0].number }),
      measures,
      ...(unplayed.length === 0 ? {} : { unplayedMeasures: unplayed }),
      scoreSteps: passage.scoreSteps,
      experts: passage.experts,
    },
    record,
  );
}

/** The passage's measures named as its score numbers its endings, worked out once for each passage, since the analysis is read again as it grows. */
function endingsOf(
  passage: PreparedPassage,
): ReturnType<typeof measuresWithEndings> {
  const known = endingsByPassage.get(passage);
  if (known !== undefined) return known;
  const found = measuresWithEndings(passage.measures, passage.steps);
  endingsByPassage.set(passage, found);
  return found;
}

const endingsByPassage = new WeakMap<
  PreparedPassage,
  ReturnType<typeof measuresWithEndings>
>();

/** The whole analysis of the passage, as the engine works it out, worked out at once. */
export function analysisOfPrepared(passage: PreparedPassage): Analysis {
  const record = passageRecordOf(passage);
  for (const delta of analysisDeltasOf(record.observations))
    record.append(delta);
  return recordedAnalysisOf(passage, record);
}
