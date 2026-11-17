import { describe, expect, it } from "vitest";
import { steps } from "#state/harmonicAnalysis/clementiSonatinaSteps.ts";
import {
  analysisInSteps,
  analysisOfPrepared,
  type PreparedPassage,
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

  it("works out an event for each step", () => {
    expect(analysis.events).toHaveLength(prepared.steps.length);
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

describe("analysisInSteps", () => {
  const progress = [...analysisInSteps(prepared)];
  const shown = progress.flatMap((each) =>
    each.soFar === undefined ? [] : [each.soFar],
  );

  it("tells after each event how many events have been heard", () => {
    expect(new Set(progress.map((each) => each.heard)).size).toBe(
      prepared.steps.length,
    );
  });

  it("shows the analysis so far at the end of the first measure", () => {
    expect(shown[0]?.events).toHaveLength(
      prepared.steps.filter((step) => step.measureNumber === 1).length,
    );
  });

  it("shows the analysis so far only at the end of a measure", () => {
    expect(
      shown.every((analysis) => {
        const next = prepared.steps[analysis.events.length];
        const last = prepared.steps[analysis.events.length - 1];
        return next?.measureIndex !== last?.measureIndex;
      }),
    ).toBe(true);
  });

  it("shows the same readings so far as the whole analysis holds at that event", () => {
    const whole = analysisOfPrepared(prepared);
    const first = shown[0];
    expect(first?.events.at(-1)?.likelihoods).toEqual(
      whole.events[(first?.events.length ?? 0) - 1]?.likelihoods,
    );
  });
});
