// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { createBuiltInEffects, readScore } from "#web/effects/built-in.ts";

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

const builtIns = (fetchFile = serve) => createBuiltInEffects(fetchFile);

describe("readScore", () => {
  it("returns the MusicXML of a piece the user added as it is", async () => {
    expect(await readScore({ kind: "Text", musicXml: score }, serve)).toBe(
      score,
    );
  });

  it("decompresses the file of a built-in piece", async () => {
    expect(
      await readScore({ kind: "BuiltInFile", file: "study.mxl" }, serve),
    ).toBe(score);
  });

  it("fails for a built-in file that is not served", async () => {
    await expect(
      readScore({ kind: "BuiltInFile", file: "missing.mxl" }, serve),
    ).rejects.toThrow(/404/);
  });
});

describe("createBuiltInEffects", () => {
  it("lists every entry of the shipped manifest", async () => {
    const listing = await builtIns().listBuiltIns();
    expect(listing.entries).toHaveLength(
      JSON.parse(readFileSync("public/built-in/manifest.json", "utf8")).length,
    );
  });

  it("lists the collections with the entries", async () => {
    const listing = await builtIns().listBuiltIns();
    expect(listing.collections).toEqual([
      { id: "studies", title: "Studies", pieces: ["study"] },
    ]);
  });

  it("fails to list when the collections cannot be read", async () => {
    const listing = builtIns((url) =>
      url.endsWith("/built-in/collections.json")
        ? Promise.resolve(new Response("", { status: 404 }))
        : serve(url),
    ).listBuiltIns();
    await expect(listing).rejects.toThrow(/404/);
  });

  it("lists the shipped grades with the entries", async () => {
    const listing = await builtIns().listBuiltIns();
    expect(listing.grades).toEqual(grades);
  });

  it("lists no grades when none can be read", async () => {
    const listing = await builtIns(serveWithoutAnalyses).listBuiltIns();
    expect(listing.grades).toBeUndefined();
  });

  it("reads the shipped index", async () => {
    expect(await builtIns().readBuiltInIndex()).toEqual(index);
  });

  it("fails to read an index that is not shipped", async () => {
    await expect(
      builtIns(serveWithoutAnalyses).readBuiltInIndex(),
    ).rejects.toThrow(/404/);
  });

  it("loads a piece's MusicXML", async () => {
    expect(await builtIns().loadBuiltIn("study.mxl")).toBe(score);
  });

  it("fails to load a missing file", async () => {
    await expect(builtIns().loadBuiltIn("missing.mxl")).rejects.toThrow(/404/);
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
