// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { OpenSheetMusicDisplay } from "opensheetmusicdisplay";
import { describe, expect, it } from "vitest";
import type { Incoming } from "../protocol";
import { createExcerptBridge } from "./excerpt";

const littleStudy = readFileSync("e2e/fixtures/little-study.musicxml", "utf8");

function requestExcerpt(firstMeasure: number, lastMeasure: number) {
  const messages: Incoming[] = [];
  createExcerptBridge((message) => messages.push(message)).handle({
    tag: "excerpt/build",
    requestId: "e1",
    musicXml: littleStudy,
    firstMeasure,
    lastMeasure,
    adaptations: [],
  });
  return messages;
}

describe("createExcerptBridge", () => {
  it("emits an excerpt that OpenSheetMusicDisplay can load", async () => {
    const [message] = requestExcerpt(0, 1);
    const xml = message?.tag === "excerpt/built" ? message.musicXml : "";
    const osmd = new OpenSheetMusicDisplay(document.createElement("div"), {
      autoResize: false,
      backend: "svg",
    });
    await osmd.load(xml);
    expect(osmd.Sheet.SourceMeasures).toHaveLength(2);
  });

  it("answers with the request id", () => {
    expect(requestExcerpt(0, 1)[0]).toMatchObject({
      tag: "excerpt/built",
      requestId: "e1",
    });
  });

  it("emits a failure for measures outside the score", () => {
    expect(requestExcerpt(5, 9)[0]).toMatchObject({
      tag: "excerpt/failed",
      requestId: "e1",
    });
  });

  it("does not handle other messages", () => {
    const bridge = createExcerptBridge(() => {});
    expect(bridge.handle({ tag: "playback/stop" })).toBe(false);
  });
});
