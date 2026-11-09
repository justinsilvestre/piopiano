import { describe, expect, it } from "vitest";
import {
  formatShippedAnalyses,
  leftoverPieceIds,
  outdatedPieceIds,
  type ShippedAnalysis,
} from "./shipped-analyses";

function shipped(
  pieceId: string,
  scoreHash: string,
  analyserVersion = 4,
): ShippedAnalysis {
  return { pieceId, analyserVersion, scoreHash, candidates: [] };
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

describe("formatShippedAnalyses", () => {
  it("puts each analysis on its own line", () => {
    expect(
      formatShippedAnalyses([shipped("one", "a"), shipped("two", "b")]).split(
        "\n",
      ),
    ).toHaveLength(5);
  });
});
