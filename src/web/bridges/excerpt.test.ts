// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { OpenSheetMusicDisplay } from "opensheetmusicdisplay";
import { describe, expect, it } from "vitest";
import { createExcerptBridge } from "#web/bridges/excerpt.ts";
import type { Incoming } from "#web/protocol.ts";

const littleStudy = readFileSync("e2e/fixtures/little-study.musicxml", "utf8");

async function requestExcerpt(firstMeasure: number, lastMeasure: number) {
  const messages: Incoming[] = [];
  createExcerptBridge((message) => messages.push(message)).handle({
    tag: "excerpt/build",
    requestId: "e1",
    score: { kind: "text", musicXml: littleStudy },
    firstMeasure,
    lastMeasure,
    adaptations: [],
    tempoBpm: 72,
  });
  await new Promise((resolve) => setTimeout(resolve, 0));
  return messages;
}

describe("createExcerptBridge", () => {
  it("emits an excerpt that OpenSheetMusicDisplay can load", async () => {
    const [message] = await requestExcerpt(0, 1);
    const xml = message?.tag === "excerpt/built" ? message.musicXml : "";
    const osmd = new OpenSheetMusicDisplay(document.createElement("div"), {
      autoResize: false,
      backend: "svg",
    });
    await osmd.load(xml);
    expect(osmd.Sheet.SourceMeasures).toHaveLength(2);
  });

  it("answers with the request id", async () => {
    expect((await requestExcerpt(0, 1))[0]).toMatchObject({
      tag: "excerpt/built",
      requestId: "e1",
    });
  });

  it("emits a failure for measures outside the score", async () => {
    expect((await requestExcerpt(5, 9))[0]).toMatchObject({
      tag: "excerpt/failed",
      requestId: "e1",
    });
  });

  it("does not handle other messages", () => {
    const bridge = createExcerptBridge(() => {});
    expect(bridge.handle({ tag: "playback/stop" })).toBe(false);
  });
});
