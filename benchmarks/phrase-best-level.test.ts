import { describe, expect, it } from "vitest";
import { bestLevelOf, matchOf } from "./phrase-best-level";
import type { LevelFigures, PhraseResult } from "./phrase-figures";
import type { PhraseLevel } from "./phrase-levels";

const result = (hindsight: PhraseResult["hindsight"]): PhraseResult => ({
  where: "m1 b1 to m4 b1",
  cadence: true,
  atTheTime: hindsight,
  hindsight,
  goalAtTheTime: true,
  goalInHindsight: true,
});

const levelOf = (
  level: PhraseLevel,
  named: number,
  goals: Readonly<{ all: number; false: number }>,
): LevelFigures => ({
  level,
  references: [
    ...Array.from({ length: named }, () => result("Named")),
    ...Array.from({ length: 4 - named }, () => result("NeverNamed")),
  ],
  falseInHindsight: Array.from({ length: goals.false }, () => "m1 b1"),
  goalsInHindsight: goals.all,
});

describe("matchOf", () => {
  it("takes the harmonic mean of the phrases named and the goals at an expert's end", () => {
    expect(matchOf(levelOf(2, 2, { all: 4, false: 2 }))).toBe(0.5);
  });

  it("gives a level with no goals no match", () => {
    expect(matchOf(levelOf(1, 0, { all: 0, false: 0 }))).toBe(0);
  });
});

describe("bestLevelOf", () => {
  it("takes the level that matches best", () => {
    expect(
      bestLevelOf([
        levelOf(1, 3, { all: 4, false: 0 }),
        levelOf(2, 2, { all: 4, false: 2 }),
      ]),
    ).toBe(1);
  });

  it("takes the higher level where two tie", () => {
    expect(
      bestLevelOf([
        levelOf(1, 0, { all: 0, false: 0 }),
        levelOf(2, 0, { all: 0, false: 0 }),
      ]),
    ).toBe(2);
  });
});
