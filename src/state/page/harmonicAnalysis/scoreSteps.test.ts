import { describe, expect, it } from "vitest";
import { clementiSonatina } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatina.ts";
import { engineClementiSonatina } from "#state/harmonicAnalysis/clementiSonatina/engineClementiSonatina.ts";
import { scoreStepOf } from "#state/page/harmonicAnalysis/scoreSteps.ts";

describe("scoreStepOf", () => {
  it("writes an event at the score's step of the same index by default", () => {
    expect(scoreStepOf(clementiSonatina, 4)).toBe(4);
  });

  it("writes an event at the step the analysis gives", () => {
    expect(scoreStepOf({ ...clementiSonatina, scoreSteps: [0, 3] }, 1)).toBe(3);
  });

  it("writes the end of the music at the last note's step", () => {
    const analysis = engineClementiSonatina();
    expect(scoreStepOf(analysis, analysis.events.length - 1)).toBe(
      analysis.events.length - 2,
    );
  });

  it("writes the end of the music where the analysis writes the last note", () => {
    const analysis = engineClementiSonatina();
    const scoreSteps = analysis.events.map((_, index) => index + 10);
    expect(
      scoreStepOf({ ...analysis, scoreSteps }, analysis.events.length - 1),
    ).toBe(analysis.events.length + 8);
  });
});
