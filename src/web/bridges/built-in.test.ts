// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import type { Incoming, Outgoing } from "../protocol";
import { createBuiltInBridge, readScore } from "./built-in";

const score = `<?xml version="1.0"?><score-partwise version="4.0"><part-list/></score-partwise>`;

const archive = zipSync({ "score.musicxml": strToU8(score) });

/** Answers like a server holding one compressed score and the shipped manifest. */
function serve(url: string): Promise<Response> {
  if (url.endsWith("/built-in/study.mxl"))
    return Promise.resolve(new Response(archive));
  if (url.endsWith("/built-in/manifest.json"))
    return Promise.resolve(
      new Response(readFileSync("public/built-in/manifest.json")),
    );
  return Promise.resolve(new Response("", { status: 404 }));
}

async function answerTo(message: Outgoing) {
  const messages: Incoming[] = [];
  const bridge = createBuiltInBridge((sent) => messages.push(sent), serve);
  await bridge.handle(message);
  return messages[0];
}

describe("readScore", () => {
  it("returns the MusicXML of a piece the user added as it is", async () => {
    expect(await readScore({ kind: "text", musicXml: score }, serve)).toBe(
      score,
    );
  });

  it("decompresses the file of a built-in piece", async () => {
    expect(await readScore({ kind: "builtIn", file: "study.mxl" }, serve)).toBe(
      score,
    );
  });

  it("fails for a built-in file that is not served", async () => {
    await expect(
      readScore({ kind: "builtIn", file: "missing.mxl" }, serve),
    ).rejects.toThrow(/404/);
  });
});

describe("createBuiltInBridge", () => {
  it("lists every entry of the shipped manifest", async () => {
    const message = await answerTo({ tag: "builtIn/list" });
    expect(message?.tag === "builtIn/listed" && message.entries).toHaveLength(
      100,
    );
  });

  it("answers a load with the piece's MusicXML", async () => {
    expect(
      await answerTo({
        tag: "builtIn/load",
        pieceId: "study",
        file: "study.mxl",
      }),
    ).toEqual({
      tag: "builtIn/loaded",
      pieceId: "study",
      musicXml: score,
    });
  });

  it("answers a load of a missing file with a failure", async () => {
    expect(
      await answerTo({
        tag: "builtIn/load",
        pieceId: "study",
        file: "missing.mxl",
      }),
    ).toMatchObject({ tag: "builtIn/loadFailed", pieceId: "study" });
  });

  it("does not handle other messages", async () => {
    const bridge = createBuiltInBridge(() => {}, serve);
    expect(await bridge.handle({ tag: "playback/stop" })).toBe(false);
  });
});

describe("the shipped manifest", () => {
  const entries: { file: string }[] = JSON.parse(
    readFileSync("public/built-in/manifest.json", "utf8"),
  );

  it("names only files that are shipped", () => {
    expect(
      entries.filter((entry) => {
        try {
          readFileSync(`public/built-in/${entry.file}`);
          return false;
        } catch {
          return true;
        }
      }),
    ).toEqual([]);
  });
});
