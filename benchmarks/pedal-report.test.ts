import { describe, expect, it } from "vitest";
import type { PedalFigures } from "./pedal-figures";
import { pedalLines, pedalSection } from "./pedal-report";

const figures: PedalFigures = {
  minutes: 2,
  references: [
    {
      expert: "DT",
      agreement: "Both",
      where: "m8 b1 on G",
      atTheTime: "Named",
      hindsight: "HeldPreferred",
      isHeldThroughout: false,
    },
    {
      expert: "DT",
      agreement: "Both",
      where: "m20 b1 on C",
      atTheTime: "NeverNamed",
      hindsight: "NeverNamed",
      isHeldThroughout: true,
    },
  ],
  falseInHindsight: ["m30 b1"],
};

const section = () => pedalSection([{ kind: "Sonatas", figures: [figures] }]);

describe("pedalSection", () => {
  it("gives a row to each kind and agreement of the experts", () => {
    expect(section()[2]?.split("\n")).toHaveLength(3);
  });

  it("writes the pedals named before those heard as a held harmony", () => {
    expect(section()[2]).toContain(
      "| Sonatas | both experts | 2 | 1 (50%) | 0 (0%) | 0 (0%) / 0 (0%) | 0 (0%) / 1 (50%) | 0 (0%) / 0 (0%) |",
    );
  });

  it("counts the pedals the expert's chords hold throughout, and those of them not named", () => {
    expect(section()[2]).toContain("| 1 (50%) | 1 |");
  });

  it("counts the pedal tones no expert marks per minute", () => {
    expect(section()[5]).toContain("| Sonatas | 2.0 | 1 | 0.50 |");
  });
});

describe("pedalLines", () => {
  it("says where the engine leaves each expert's pedal", () => {
    expect(pedalLines(figures)[0]?.split("\n")[0]).toBe(
      "- m8 b1 on G (DT; both experts): at the time named; in hindsight held harmony preferred.",
    );
  });
});
