import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  type Collection,
  findCollectionProblems,
  type ManifestEntry,
} from "./built-in-collections";

const builtInFolder = path.resolve(import.meta.dirname, "../public/built-in");

function piece(id: string): ManifestEntry {
  return { id, file: `${id}.mxl` };
}

function collection(id: string, pieces: string[]): Collection {
  return { id, title: id, description: "", pieces };
}

function readJson<T>(name: string): T {
  return JSON.parse(fs.readFileSync(path.join(builtInFolder, name), "utf8"));
}

const anyFile = () => true;

describe("findCollectionProblems", () => {
  it("finds none when every piece is in exactly one collection", () => {
    expect(
      findCollectionProblems(
        [piece("a"), piece("b")],
        [collection("one", ["a"]), collection("two", ["b"])],
        anyFile,
      ),
    ).toEqual([]);
  });

  it("reports a piece in no collection", () => {
    expect(
      findCollectionProblems([piece("a")], [collection("one", [])], anyFile),
    ).toEqual(["Piece a is in no collection."]);
  });

  it("reports a piece in more than one collection", () => {
    expect(
      findCollectionProblems(
        [piece("a")],
        [collection("one", ["a"]), collection("two", ["a"])],
        anyFile,
      ),
    ).toEqual(["Piece a is in more than one collection."]);
  });

  it("reports a collection listing an unknown piece", () => {
    expect(
      findCollectionProblems([], [collection("one", ["a"])], anyFile),
    ).toEqual(["Collections list a, which is not in the manifest."]);
  });

  it("reports a piece id used twice in the manifest", () => {
    expect(
      findCollectionProblems(
        [piece("a"), piece("a")],
        [collection("one", ["a"])],
        anyFile,
      ),
    ).toEqual(["Piece id a appears more than once in the manifest."]);
  });

  it("reports a collection id used twice", () => {
    expect(
      findCollectionProblems(
        [piece("a"), piece("b")],
        [collection("one", ["a"]), collection("one", ["b"])],
        anyFile,
      ),
    ).toEqual(["Collection id one appears more than once."]);
  });

  it("reports a missing file", () => {
    expect(
      findCollectionProblems(
        [piece("a")],
        [collection("one", ["a"])],
        () => false,
      ),
    ).toEqual(["File a.mxl of piece a is missing."]);
  });
});

describe("the shipped built-in pieces and collections", () => {
  it("agree with each other and with the files", () => {
    expect(
      findCollectionProblems(
        readJson<ManifestEntry[]>("manifest.json"),
        readJson<Collection[]>("collections.json"),
        (file) => fs.existsSync(path.join(builtInFolder, file)),
      ),
    ).toEqual([]);
  });
});
