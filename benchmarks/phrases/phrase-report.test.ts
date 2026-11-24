import { describe, expect, it } from "vitest";
import type { PhraseFigures, PhraseResult } from "./phrase-figures";
import { phraseLines, phraseSection } from "./phrase-report";

const phrase = (overrides: Partial<PhraseResult>): PhraseResult => ({
  where: "m1 b1 to m4 b1",
  cadence: true,
  atTheTime: "Named",
  hindsight: "MostLikely",
  goalAtTheTime: true,
  goalInHindsight: true,
  ...overrides,
});

const figures: PhraseFigures = {
  expert: "DCML",
  minutes: 2,
  references: [
    phrase({}),
    phrase({
      where: "m5 b1 to m8 b1",
      atTheTime: "NeverNamed",
      hindsight: "SetAside",
      goalInHindsight: false,
    }),
    phrase({ where: "m9 b1 to m12 b1", cadence: false }),
  ],
  falseInHindsight: ["m6 b1"],
  levels: [],
  bestLevel: 2,
  triples: undefined,
};

const section = () => phraseSection([{ kind: "Sonatas", figures: [figures] }]);

describe("phraseSection", () => {
  it("gives a row to each kind, expert, and way of ending", () => {
    expect(section()[3]?.split("\n")).toHaveLength(4);
  });

  it("writes the phrases named before those most likely", () => {
    expect(section()[3]).toContain(
      "| Sonatas | DCML | with the expert's cadence | 2 | 1 (50%) | 1 (50%) | 0 (0%) | 1 (50%) |",
    );
  });

  it("writes the goals named at the time and in hindsight", () => {
    expect(section()[3]).toContain("| 2 (100%) / 1 (50%) |");
  });

  it("counts the phrase ends no expert gives per minute beside the expert's phrases", () => {
    expect(section()[6]).toContain(
      "| Sonatas | DCML | 2.0 | 1.50 | 1 | 0.50 |",
    );
  });

  it("says first that the phrases are one expert's", () => {
    expect(section()[1]).toContain("one expert's phrases");
  });
});

describe("phraseLines", () => {
  it("says where the engine leaves each of the expert's phrases", () => {
    expect(phraseLines(figures)[1]?.split("\n")[2]).toBe(
      "- m9 b1 to m12 b1 (no cadence): at the time named; in hindsight named, most likely.",
    );
  });
});
