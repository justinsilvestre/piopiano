import { describe, expect, it } from "vitest";
import { engineClementiSonatina } from "#state/harmonicAnalysis/clementiSonatina/engineClementiSonatina.ts";
import { expectationsAt } from "#state/page/harmonicAnalysis/hearing.ts";

describe("expectationsAt", () => {
  const analysis = engineClementiSonatina();
  const end = analysis.events.length - 1;
  const openAt = (event: number) =>
    expectationsAt(analysis, event).filter((each) => each.outcome === "Open");

  it("keeps expectations open at the last note", () => {
    expect(openAt(end - 1).length).toBeGreaterThan(0);
  });

  it("keeps none open at the end of the music", () => {
    expect(openAt(end)).toEqual([]);
  });

  it("keeps the expectations answered at the end of the music", () => {
    const answered = (event: number) =>
      expectationsAt(analysis, event).filter((each) => each.outcome !== "Open")
        .length;
    expect(answered(end)).toBeGreaterThanOrEqual(answered(end - 1));
  });
});
