import { describe, expect, it } from "vitest";
import { likelihoodsAt, snapshotAt } from "#state/harmonicAnalysis/analysis.ts";
import { steps } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatinaSteps.ts";
import { analysisDeltasOf } from "#state/harmonicAnalysis/engine/output/analysisDeltas.ts";
import {
  analysisOfPrepared,
  type PreparedPassage,
  passageRecordOf,
  recordedAnalysisOf,
} from "#state/harmonicAnalysis/preparedPassage.ts";

/** The first two measures of Clementi's Sonatina, drawn on a score that is taken to start one step earlier, with one expert's two labels. */
const prepared: PreparedPassage = {
  name: "clementi",
  title: "Sonatina",
  composer: "Clementi",
  excerpt: "Measures 1 to 2",
  musicXml: "",
  steps: steps.filter((step) => step.measureNumber <= 2),
  scoreSteps: steps
    .filter((step) => step.measureNumber <= 2)
    .map((_, index) => index + 1),
  measures: [
    { number: 1, start: 0, length: 1 },
    { number: 2, start: 1, length: 1 },
  ],
  experts: [
    {
      name: "Expert",
      labels: [
        { numeral: "I", key: "C major", measure: 1, beat: 1, start: 0, end: 1 },
        { numeral: "V", key: "C major", measure: 2, beat: 1, start: 1, end: 2 },
      ],
    },
  ],
};

describe("analysisOfPrepared", () => {
  const analysis = analysisOfPrepared(prepared);

  it("works out an event for each step, and one for the end of the music", () => {
    expect(analysis.events).toHaveLength(prepared.steps.length + 1);
  });

  it("keeps where each event is drawn on the score", () => {
    expect(analysis.scoreSteps?.[0]).toBe(1);
  });

  it("keeps the experts' labels", () => {
    expect(analysis.experts?.[0]?.labels.map((label) => label.numeral)).toEqual(
      ["I", "V"],
    );
  });
});

describe("recordedAnalysisOf", () => {
  const record = passageRecordOf(prepared);
  const deltas = [...analysisDeltasOf(record.observations)];
  for (const delta of deltas.slice(0, 5)) record.append(delta);
  const soFar = recordedAnalysisOf(prepared, record);
  for (const delta of deltas.slice(5)) record.append(delta);

  it("holds the events recorded when it was read", () => {
    expect(soFar.events).toHaveLength(5);
  });

  it("holds the same likelihoods so far as the whole analysis at that event", () => {
    const whole = analysisOfPrepared(prepared);
    expect([...(likelihoodsAt(soFar, 4) ?? [])]).toEqual([
      ...(likelihoodsAt(whole, 4) ?? []),
    ]);
  });

  it("does not see what the record gained after it was read", () => {
    expect(snapshotAt(soFar, 5)).toBeUndefined();
  });
});
