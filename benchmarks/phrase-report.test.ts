import { describe, expect, it } from "vitest";
import type { PhraseFigures } from "./phrase-figures";
import { phraseLines, phraseSection } from "./phrase-report";

const figures: PhraseFigures = {
  expert: "DCML",
  minutes: 2,
  references: [
    { where: "m1 b1 to m4 b1", atTheTime: "Named", hindsight: "MostLikely" },
    { where: "m5 b1 to m8 b1", atTheTime: "NeverNamed", hindsight: "SetAside" },
  ],
  falseInHindsight: ["m6 b1"],
};

const table = () =>
  phraseSection([{ kind: "Sonatas", figures: [figures] }])[2] ?? "";

describe("phraseSection", () => {
  it("gives a row to each kind and expert", () => {
    expect(table().split("\n")).toHaveLength(3);
  });

  it("writes the phrases named before those most likely", () => {
    expect(table()).toContain(
      "| Sonatas | DCML | 2 | 1 (50%) | 1 (50%) | 0 (0%) | 1 (50%) |",
    );
  });

  it("counts the phrase ends no expert gives per minute", () => {
    expect(table()).toContain("| 2.0 | 1 | 0.50 |");
  });
});

describe("phraseLines", () => {
  it("says where the engine leaves each of the expert's phrases", () => {
    expect(phraseLines(figures)[1]).toBe(
      "- m1 b1 to m4 b1: at the time named; in hindsight named, most likely.\n- m5 b1 to m8 b1: at the time never named; in hindsight set aside.",
    );
  });
});
