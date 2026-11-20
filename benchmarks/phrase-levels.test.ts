import { describe, expect, it } from "vitest";
import { keyForTest } from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import { phraseBegun } from "#state/harmonicAnalysis/patterns/cadence.ts";
import { bestPathAt, phraseUnitOf, unitsAt } from "./phrase-levels";
import { phraseForTest, readingForTest } from "./phrase-test-readings";

describe("phraseUnitOf", () => {
  it("puts a phrase a cadence ends at level 2", () => {
    expect(phraseUnitOf(phraseForTest(0, 12))?.level).toBe(2);
  });

  it("gives a phrase a cadence ends its goal", () => {
    expect(phraseUnitOf(phraseForTest(0, 12))?.goal).toBe(12);
  });

  it("puts a phrase under way at level 2", () => {
    expect(
      phraseUnitOf(phraseForTest(0, 12, { pattern: phraseBegun }))?.level,
    ).toBe(2);
  });

  it("gives a phrase under way no goal", () => {
    expect(
      phraseUnitOf(phraseForTest(0, 12, { pattern: phraseBegun }))?.goal,
    ).toBeUndefined();
  });

  it("puts a hypothesis of another kind at no level", () => {
    expect(phraseUnitOf(keyForTest("key", [0, 4]))).toBeUndefined();
  });
});

describe("unitsAt", () => {
  it("finds no units at level 1 yet", () => {
    expect(unitsAt(readingForTest([phraseForTest(0, 12)]), 1)).toHaveLength(0);
  });
});

describe("bestPathAt", () => {
  it("keeps only the most likely live units", () => {
    expect(
      bestPathAt(
        readingForTest([phraseForTest(0, 12), phraseForTest(0, 20)], {
          "phrase:0:12": 1,
          "phrase:0:20": 0.5,
        }),
        2,
      ).map((each) => each.hypothesis.id),
    ).toEqual(["phrase:0:12"]);
  });
});
