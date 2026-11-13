// @vitest-environment jsdom
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { isMusicXml, readScores, unpackMxl } from "#web/effects/files.ts";

const score = `<?xml version="1.0"?>
<score-partwise version="4.0">
  <work><work-title>Little Study</work-title></work>
  <identification><creator type="composer">A. Composer</creator></identification>
  <part-list/>
</score-partwise>`;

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

describe("readScores", () => {
  const scoreFile = (name: string) => new File([score], name);
  const textFile = (name: string) => new File(["hello"], name);

  it("reads every readable score", async () => {
    const { scores } = await readScores([
      scoreFile("a.xml"),
      scoreFile("b.xml"),
    ]);
    expect(scores.map((picked) => picked.name)).toEqual(["a.xml", "b.xml"]);
  });

  it("reads what a score declares about itself", async () => {
    const { scores } = await readScores([scoreFile("a.xml")]);
    expect(scores[0]?.declared.workTitle).toBe("Little Study");
  });

  it("turns down a file that is not a score, with the reason", async () => {
    const { rejections } = await readScores([
      textFile("a.txt"),
      scoreFile("b.xml"),
    ]);
    expect(rejections).toEqual([
      { name: "a.txt", reason: "the file is not a MusicXML score" },
    ]);
  });
});
