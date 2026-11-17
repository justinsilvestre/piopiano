import { describe, expect, it } from "vitest";
import { clementiSonatina } from "#state/harmonicAnalysis/clementiSonatina.ts";
import { scoreStepOf } from "#state/page/harmonicAnalysisScoreSteps.ts";

describe("scoreStepOf", () => {
  it("writes an event at the score's step of the same index by default", () => {
    expect(scoreStepOf(clementiSonatina, 4)).toBe(4);
  });

  it("writes an event at the step the analysis gives", () => {
    expect(scoreStepOf({ ...clementiSonatina, scoreSteps: [0, 3] }, 1)).toBe(3);
  });
});
