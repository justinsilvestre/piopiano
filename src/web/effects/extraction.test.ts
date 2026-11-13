// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createExtractionEffects, takeNext } from "#web/effects/extraction.ts";

const littleStudy = readFileSync("e2e/fixtures/little-study.musicxml", "utf8");

describe("createExtractionEffects", () => {
  it("extracts the steps of a score", async () => {
    const extracted = await createExtractionEffects().extractScore({
      kind: "Text",
      musicXml: littleStudy,
    });
    expect(extracted.steps.length).toBeGreaterThan(0);
  });

  it("fails for a broken score", async () => {
    await expect(
      createExtractionEffects().extractScore({
        kind: "Text",
        musicXml: "<nope/>",
      }),
    ).rejects.toThrow();
  });
});

describe("takeNext", () => {
  const builtIn = (pieceId: string) =>
    ({
      pieceId,
      score: { kind: "BuiltInFile", file: `${pieceId}.mxl` },
    }) as const;
  const own = (pieceId: string) =>
    ({
      pieceId,
      score: { kind: "Text", musicXml: "<score-partwise/>" },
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
