// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { OpenSheetMusicDisplay } from "opensheetmusicdisplay";
import { describe, expect, it } from "vitest";
import { createExcerptEffects } from "#web/effects/excerpt.ts";

const littleStudy = readFileSync("e2e/fixtures/little-study.musicxml", "utf8");

function requestExcerpt(firstMeasure: number, lastMeasure: number) {
  return createExcerptEffects().buildExcerpt(
    { kind: "Text", musicXml: littleStudy },
    {
      firstMeasure,
      lastMeasure,
      adaptations: [],
      tempoBpm: 72,
      layout: "OnItsOwn",
    },
  );
}

describe("createExcerptEffects", () => {
  it("builds an excerpt that OpenSheetMusicDisplay can load", async () => {
    const xml = await requestExcerpt(0, 1);
    const osmd = new OpenSheetMusicDisplay(document.createElement("div"), {
      autoResize: false,
      backend: "svg",
    });
    await osmd.load(xml);
    expect(osmd.Sheet.SourceMeasures).toHaveLength(2);
  });

  it("fails for measures outside the score", async () => {
    await expect(requestExcerpt(5, 9)).rejects.toThrow();
  });
});
