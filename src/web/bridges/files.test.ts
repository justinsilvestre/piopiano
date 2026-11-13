// @vitest-environment jsdom
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { importScores, isMusicXml, unpackMxl } from "#web/bridges/files.ts";
import type { Incoming } from "#web/protocol.ts";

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

describe("importScores", () => {
  async function messagesFor(files: File[]): Promise<Incoming[]> {
    const messages: Incoming[] = [];
    await importScores(files, (message) => messages.push(message));
    return messages;
  }

  const scoreFile = (name: string) => new File([score], name);
  const textFile = (name: string) => new File(["hello"], name);

  it("emits every readable score in one message", async () => {
    const messages = await messagesFor([
      scoreFile("a.xml"),
      scoreFile("b.xml"),
    ]);
    expect(messages).toEqual([
      expect.objectContaining({
        tag: "files/scores",
        files: [
          expect.objectContaining({ name: "a.xml" }),
          expect.objectContaining({ name: "b.xml" }),
        ],
      }),
    ]);
  });

  it("reports unreadable files after the readable scores", async () => {
    const messages = await messagesFor([textFile("a.txt"), scoreFile("b.xml")]);
    expect(messages.map((message) => message.tag)).toEqual([
      "files/scores",
      "files/rejected",
    ]);
  });

  it("emits no scores message when no file can be read", async () => {
    const messages = await messagesFor([textFile("a.txt")]);
    expect(messages.map((message) => message.tag)).toEqual(["files/rejected"]);
  });
});
