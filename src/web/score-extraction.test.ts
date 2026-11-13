// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { extractFromXml } from "#web/score-extraction.ts";

const littleStudy = readFileSync("e2e/fixtures/little-study.musicxml", "utf8");

describe("extractFromXml", () => {
  it("lists the steps of the score", async () => {
    const { steps } = await extractFromXml(littleStudy);
    expect(steps.length).toBeGreaterThan(0);
  });

  it("lists the written measures of the score in order", async () => {
    const { measures } = await extractFromXml(littleStudy);
    expect(measures.map((measure) => measure.index)).toEqual(
      measures.map((_, position) => position),
    );
  });

  it("rejects a document that is not a score", async () => {
    await expect(extractFromXml("<nope/>")).rejects.toThrow();
  });
});
