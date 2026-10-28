// @vitest-environment jsdom
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { isMusicXml, parseScoreMetadata, unpackMxl } from "./files";

const score = `<?xml version="1.0"?>
<score-partwise version="4.0">
  <work><work-title>Little Study</work-title></work>
  <identification><creator type="composer">A. Composer</creator></identification>
  <part-list/>
</score-partwise>`;

describe("parseScoreMetadata", () => {
  it("reads the work title and composer", () => {
    expect(parseScoreMetadata(score)).toEqual({
      title: "Little Study",
      composer: "A. Composer",
    });
  });

  it("falls back to the movement title", () => {
    expect(
      parseScoreMetadata(
        "<score-partwise><movement-title>Allegro</movement-title></score-partwise>",
      ).title,
    ).toBe("Allegro");
  });

  it("leaves fields empty when the score names nothing", () => {
    expect(parseScoreMetadata("<score-partwise/>")).toEqual({
      title: "",
      composer: "",
    });
  });
});

describe("isMusicXml", () => {
  it("accepts a partwise score", () => {
    expect(isMusicXml(score)).toBe(true);
  });

  it("rejects other XML", () => {
    expect(isMusicXml("<html><body/></html>")).toBe(false);
  });

  it("rejects text that is not XML", () => {
    expect(isMusicXml("hello")).toBe(false);
  });
});

describe("unpackMxl", () => {
  it("follows the container manifest to the score", () => {
    const archive = zipSync({
      "META-INF/container.xml": strToU8(
        '<container><rootfiles><rootfile full-path="study.musicxml"/></rootfiles></container>',
      ),
      "study.musicxml": strToU8(score),
      "other.xml": strToU8("<x/>"),
    });
    expect(unpackMxl(archive)).toBe(score);
  });

  it("falls back to the first XML file outside META-INF", () => {
    const archive = zipSync({ "score.xml": strToU8(score) });
    expect(unpackMxl(archive)).toBe(score);
  });

  it("rejects an archive without a score", () => {
    expect(() => unpackMxl(zipSync({ "readme.txt": strToU8("hi") }))).toThrow();
  });
});
