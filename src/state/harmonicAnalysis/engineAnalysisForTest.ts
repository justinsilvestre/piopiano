import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import { analysisOfRecord } from "#state/harmonicAnalysis/analysisOfRecord.ts";
import { AnalysisRecord } from "#state/harmonicAnalysis/analysisRecord.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  stepsOf,
  type TestEvent,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import { analysisDeltasOf } from "#state/harmonicAnalysis/engine/output/analysisDeltas.ts";

/** The analysis of a short passage written out for a test, as the engine works it out from the notes. */
export function engineAnalysisOf(events: readonly TestEvent[]): Analysis {
  const record = new AnalysisRecord(observe(stepsOf(events)));
  for (const delta of analysisDeltasOf(record.observations))
    record.append(delta);
  return analysisOfRecord(
    { title: "", composer: "", excerpt: "", musicXml: "" },
    record,
  );
}
