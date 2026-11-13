// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { createBuiltInBridge, readScore } from "#web/bridges/built-in.ts";
import type { Incoming, Outgoing } from "#web/protocol.ts";

const score = `<?xml version="1.0"?><score-partwise version="4.0"><part-list/></score-partwise>`;

const archive = zipSync({ "score.musicxml": strToU8(score) });

const grades = { analyserVersion: 5, grades: { study: 1 } };

const index = { analyserVersion: 5, pieces: [["study", [[0, 3, 100]]]] };

/** Answers like a server holding one compressed score, the shipped manifest and collections, and the score's grade and exercise index. */
function serve(url: string): Promise<Response> {
  if (url.endsWith("/built-in/collections.json"))
    return Promise.resolve(
      Response.json([{ id: "studies", title: "Studies", pieces: ["study"] }]),
    );
  if (url.endsWith("/built-in/piece-grades.json"))
    return Promise.resolve(Response.json(grades));
  if (url.endsWith("/built-in/exercise-index.json"))
    return Promise.resolve(Response.json(index));
  if (url.endsWith("/built-in/study.mxl"))
    return Promise.resolve(new Response(archive));
  if (url.endsWith("/built-in/manifest.json"))
    return Promise.resolve(
      new Response(readFileSync("public/built-in/manifest.json")),
    );
  return Promise.resolve(new Response("", { status: 404 }));
}

/** Answers like `serve`, except that no grades or index are shipped. */
function serveWithoutAnalyses(url: string): Promise<Response> {
  return url.endsWith("/built-in/piece-grades.json") ||
    url.endsWith("/built-in/exercise-index.json")
    ? Promise.resolve(new Response("", { status: 404 }))
    : serve(url);
}

async function answerTo(message: Outgoing, fetchFile = serve) {
  const messages: Incoming[] = [];
  const bridge = createBuiltInBridge((sent) => messages.push(sent), fetchFile);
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
      JSON.parse(readFileSync("public/built-in/manifest.json", "utf8")).length,
    );
  });

  it("lists the collections with the entries", async () => {
    const message = await answerTo({ tag: "builtIn/list" });
    expect(message?.tag === "builtIn/listed" && message.collections).toEqual([
      { id: "studies", title: "Studies", pieces: ["study"] },
    ]);
  });

  it("fails to list when the collections cannot be read", async () => {
    const message = await answerTo({ tag: "builtIn/list" }, (url) =>
      url.endsWith("/built-in/collections.json")
        ? Promise.resolve(new Response("", { status: 404 }))
        : serve(url),
    );
    expect(message?.tag).toBe("builtIn/listFailed");
  });

  it("lists the shipped grades with the entries", async () => {
    const message = await answerTo({ tag: "builtIn/list" });
    expect(message?.tag === "builtIn/listed" && message.grades).toEqual(grades);
  });

  it("lists no grades when none can be read", async () => {
    const message = await answerTo(
      { tag: "builtIn/list" },
      serveWithoutAnalyses,
    );
    expect(message?.tag === "builtIn/listed" && message.grades).toBeNull();
  });

  it("answers a request for the index with the shipped index", async () => {
    expect(await answerTo({ tag: "builtIn/readIndex" })).toEqual({
      tag: "builtIn/indexRead",
      index,
    });
  });

  it("answers a request for an index that cannot be read with a failure", async () => {
    expect(
      await answerTo({ tag: "builtIn/readIndex" }, serveWithoutAnalyses),
    ).toMatchObject({ tag: "builtIn/indexFailed" });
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
