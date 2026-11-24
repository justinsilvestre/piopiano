import { describe, expect, it } from "vitest";
import { snapshotAt } from "#state/harmonicAnalysis/analysis.ts";
import { engineClementiSonatina } from "#state/harmonicAnalysis/clementiSonatina/engineClementiSonatina.ts";
import {
  heardAsOf,
  readingNameOf,
} from "#state/harmonicAnalysis/engine/output/readingWords.ts";

const analysis = engineClementiSonatina();
const hypotheses = snapshotAt(analysis, analysis.events.length - 1)?.hypotheses;
const passingTone = [...(hypotheses?.values() ?? [])].find(
  (each) => each.kind === "Embellishment" && each.label === "P",
);

describe("readingNameOf", () => {
  it("names a note's role by its pattern", () => {
    expect(readingNameOf(passingTone)).toBe("Passing tone");
  });
});

describe("heardAsOf", () => {
  it("hears music in a key", () => {
    expect(heardAsOf(hypotheses?.get("key:0:G"))).toBe("in G major");
  });

  it("hears a note as its role, with an article", () => {
    expect(heardAsOf(passingTone)).toBe("as a passing tone");
  });
});
