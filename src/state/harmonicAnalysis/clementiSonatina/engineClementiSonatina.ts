/** The analysis of the opening of Clementi's Sonatina in C major, Op. 36 No. 1, as the engine works it out from the notes. */
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import { musicXml } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatinaScore.ts";
import { steps } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatinaSteps.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { analysisDeltasOf } from "#state/harmonicAnalysis/engine/output/analysisDeltas.ts";
import { analysisOfRecord } from "#state/harmonicAnalysis/record/analysisOfRecord.ts";
import { AnalysisRecord } from "#state/harmonicAnalysis/record/analysisRecord.ts";

/** Works out the analysis the first time it is asked for, since that takes a moment, and keeps it. */
export function engineClementiSonatina(): Analysis {
  cached ??= analysed();
  return cached;
}

let cached: Analysis | undefined;

function analysed(): Analysis {
  const record = new AnalysisRecord(observe(steps));
  for (const delta of analysisDeltasOf(record.observations))
    record.append(delta);
  return analysisOfRecord(
    {
      title: "Sonatina in C major, Op. 36 No. 1",
      composer: "Muzio Clementi",
      excerpt: "First movement, measures 1 to 8",
      musicXml,
    },
    record,
  );
}
