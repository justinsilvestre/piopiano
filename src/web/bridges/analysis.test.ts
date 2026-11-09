// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createAnalysisBridge, extractFromXml, takeNext } from "./analysis";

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

describe("createAnalysisBridge", () => {
  it("emits the extraction for a request", async () => {
    const messages: unknown[] = [];
    const bridge = createAnalysisBridge((message) => messages.push(message));
    bridge.handle({
      tag: "score/extract",
      pieceId: "p1",
      score: { kind: "text", musicXml: littleStudy },
    });
    await waitUntil(() => messages.length > 0);
    expect(messages[0]).toMatchObject({
      tag: "score/extracted",
      pieceId: "p1",
    });
  });

  it("emits a failure for a broken score", async () => {
    const messages: unknown[] = [];
    const bridge = createAnalysisBridge((message) => messages.push(message));
    bridge.handle({
      tag: "score/extract",
      pieceId: "p2",
      score: { kind: "text", musicXml: "<nope/>" },
    });
    await waitUntil(() => messages.length > 0);
    expect(messages[0]).toMatchObject({
      tag: "score/extractFailed",
      pieceId: "p2",
    });
  });

  it("does not handle other messages", () => {
    const bridge = createAnalysisBridge(() => {});
    expect(bridge.handle({ tag: "playback/stop" })).toBe(false);
  });
});

describe("takeNext", () => {
  const builtIn = (pieceId: string) =>
    ({
      tag: "score/extract",
      pieceId,
      score: { kind: "builtIn", file: `${pieceId}.mxl` },
    }) as const;
  const own = (pieceId: string) =>
    ({
      tag: "score/extract",
      pieceId,
      score: { kind: "text", musicXml: "<score-partwise/>" },
    }) as const;

  it("takes a piece the user added before built-in pieces waiting ahead of it", () => {
    expect(takeNext([builtIn("a"), builtIn("b"), own("c")])?.pieceId).toBe("c");
  });

  it("takes the first built-in piece when no piece of the user's waits", () => {
    expect(takeNext([builtIn("a"), builtIn("b")])?.pieceId).toBe("a");
  });

  it("removes the request it takes", () => {
    const waiting = [builtIn("a"), own("c")];
    takeNext(waiting);
    expect(waiting.map((request) => request.pieceId)).toEqual(["a"]);
  });
});

async function waitUntil(done: () => boolean) {
  for (let tries = 0; tries < 200 && !done(); tries++)
    await new Promise((resolve) => setTimeout(resolve, 25));
}
