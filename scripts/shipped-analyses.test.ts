import { describe, expect, it } from "vitest";
import {
  formatShippedFiles,
  leftoverPieceIds,
  outdatedPieceIds,
  type ShippedAnalysis,
  type ShippedFiles,
  shippedAnalyses,
} from "./shipped-analyses";

function shipped(
  pieceId: string,
  scoreHash: string,
  analyserVersion = 4,
): ShippedAnalysis {
  return { pieceId, analyserVersion, scoreHash, grade: 1, excerpts: [] };
}

function filesOf(analyses: ShippedAnalysis[], analyserVersion = 4) {
  const formatted = formatShippedFiles(analyses, analyserVersion);
  return {
    index: JSON.parse(formatted.index),
    grades: JSON.parse(formatted.grades),
    hashes: JSON.parse(formatted.hashes),
  } satisfies ShippedFiles;
}

describe("outdatedPieceIds", () => {
  it("leaves out a piece analysed from the same score by the same analyser", () => {
    expect(
      outdatedPieceIds(
        [{ pieceId: "minuet", scoreHash: "a" }],
        [shipped("minuet", "a")],
        4,
      ),
    ).toEqual([]);
  });

  it("lists a piece with no analysis", () => {
    expect(
      outdatedPieceIds([{ pieceId: "minuet", scoreHash: "a" }], [], 4),
    ).toEqual(["minuet"]);
  });

  it("lists a piece whose score has changed", () => {
    expect(
      outdatedPieceIds(
        [{ pieceId: "minuet", scoreHash: "b" }],
        [shipped("minuet", "a")],
        4,
      ),
    ).toEqual(["minuet"]);
  });

  it("lists a piece analysed by another version of the analyser", () => {
    expect(
      outdatedPieceIds(
        [{ pieceId: "minuet", scoreHash: "a" }],
        [shipped("minuet", "a", 3)],
        4,
      ),
    ).toEqual(["minuet"]);
  });
});

describe("leftoverPieceIds", () => {
  it("lists analyses of pieces no longer in the library", () => {
    expect(
      leftoverPieceIds(
        [{ pieceId: "minuet", scoreHash: "a" }],
        [shipped("minuet", "a"), shipped("removed", "b")],
      ),
    ).toEqual(["removed"]);
  });
});

describe("formatShippedFiles", () => {
  it("puts each piece of the index on its own line", () => {
    expect(
      formatShippedFiles([shipped("one", "a"), shipped("two", "b")], 4)
        .index.trim()
        .split("\n"),
    ).toHaveLength(4);
  });

  it("writes files that shippedAnalyses reads back unchanged", () => {
    const analyses = [shipped("one", "a"), shipped("two", "b")];
    expect(shippedAnalyses(filesOf(analyses))).toEqual(analyses);
  });
});

describe("shippedAnalyses", () => {
  it("leaves out a piece missing from one of the files", () => {
    const files = filesOf([shipped("one", "a")]);
    expect(
      shippedAnalyses({ ...files, grades: { analyserVersion: 4, grades: {} } }),
    ).toEqual([]);
  });

  it("counts pieces as made by no analyser when the files' versions differ", () => {
    const files = filesOf([shipped("one", "a")]);
    expect(
      shippedAnalyses({
        ...files,
        hashes: { ...files.hashes, analyserVersion: 3 },
      })[0]?.analyserVersion,
    ).toBe(-1);
  });
});
