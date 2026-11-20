import { describe, expect, it } from "vitest";
import { keyForTest } from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import {
  cadencedGroupBegun,
  phraseBegun,
} from "#state/harmonicAnalysis/patterns/cadence.ts";
import { bestPathAt, phraseUnitOf, unitsAt } from "./phrase-levels";
import {
  cadencedGroupForTest,
  phraseForTest,
  readingForTest,
} from "./phrase-test-readings";

describe("phraseUnitOf", () => {
  it("puts a phrase a cadence ends at level 1", () => {
    expect(phraseUnitOf(phraseForTest(0, 12))?.level).toBe(1);
  });

  it("puts a cadenced group at level 2", () => {
    expect(phraseUnitOf(cadencedGroupForTest(0, 12))?.level).toBe(2);
  });

  it("gives a cadenced group its goal", () => {
    expect(phraseUnitOf(cadencedGroupForTest(0, 12))?.goal).toBe(12);
  });

  it("puts a cadenced group under way at level 2", () => {
    expect(
      phraseUnitOf(cadencedGroupForTest(0, 12, { pattern: cadencedGroupBegun }))
        ?.level,
    ).toBe(2);
  });

  it("gives a phrase a cadence ends its goal", () => {
    expect(phraseUnitOf(phraseForTest(0, 12))?.goal).toBe(12);
  });

  it("puts a phrase under way at level 1", () => {
    expect(
      phraseUnitOf(phraseForTest(0, 12, { pattern: phraseBegun }))?.level,
    ).toBe(1);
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
  it("finds no phrases at level 2", () => {
    expect(unitsAt(readingForTest([phraseForTest(0, 12)]), 2)).toHaveLength(0);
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
        1,
      ).map((each) => each.hypothesis.id),
    ).toEqual(["phrase:0:12"]);
  });
});
