/** Small deltas written out for tests of the record the screen keeps, where only the parts a test names matter. */
import type {
  Hypothesis,
  Layer,
  Segment,
} from "#state/harmonicAnalysis/analysis.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  melody,
  stepsOf,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import type {
  EventDelta,
  RankingDelta,
} from "#state/harmonicAnalysis/record/analysisDelta.ts";
import { AnalysisRecord } from "#state/harmonicAnalysis/record/analysisRecord.ts";

/** An event that changes nothing but what the test gives it. */
export function deltaOf(parts: Partial<EventDelta> = {}): EventDelta {
  return {
    onset: 0,
    heard: "",
    revisions: [],
    held: { hypotheses: [], likelihoods: [], expectations: [] },
    rankings: {},
    described: [],
    resting: [],
    rivals: [],
    ...parts,
  };
}

/** A record of a melody of four notes, grown by the given deltas, one per event. */
export function recordOf(...deltas: readonly EventDelta[]): AnalysisRecord {
  const record = new AnalysisRecord(
    observe(stepsOf(melody("C5", "E5", "G5", "C6"))),
  );
  for (const delta of deltas) record.append(delta);
  return record;
}

/** A hypothesis as the screen describes it, labelled with its id unless given a label. */
export function describedForTest(
  id: string,
  layer: Layer = "Key",
  label = id,
): Hypothesis {
  return { id, layer, label, claim: "" };
}

export function segment(id: string, from: number, to: number): Segment {
  return { id, from, to };
}

/** A ranking with no alternatives whose best path keeps the given number of segments and adds the others. */
export function rankingDeltaOf(
  bestKept: number,
  ...bestAdded: readonly Segment[]
): RankingDelta {
  return { bestKept, bestAdded, alternatives: [], margin: 1 };
}
