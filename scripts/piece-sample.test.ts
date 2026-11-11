import { describe, expect, it } from "vitest";
import { type SampleCandidate, samplePieceIds } from "./piece-sample.ts";

function library(): SampleCandidate[] {
  const grades = [1, 1, 1, 1, 2, 2, 2, 2, 3, undefined];
  return grades.map((grade, position) => ({
    pieceId: `piece-${position}`,
    grade,
    size: 1000 * (10 - position),
  }));
}

function gradesOf(pieceIds: string[], pieces: SampleCandidate[]) {
  return new Set(
    pieceIds.map(
      (pieceId) => pieces.find((piece) => piece.pieceId === pieceId)?.grade,
    ),
  );
}

describe("samplePieceIds", () => {
  it("chooses as many pieces as asked for", () => {
    expect(samplePieceIds(library(), 5)).toHaveLength(5);
  });

  it("chooses every piece when asked for more than there are", () => {
    expect(new Set(samplePieceIds(library(), 50)).size).toBe(10);
  });

  it("chooses the same pieces whatever order they are given in", () => {
    expect(samplePieceIds(library().reverse(), 6)).toEqual(
      samplePieceIds(library(), 6),
    );
  });

  it("represents every grade, and pieces without one", () => {
    const pieces = library();
    expect(gradesOf(samplePieceIds(pieces, 4), pieces)).toEqual(
      new Set([1, 2, 3, undefined]),
    );
  });

  it("chooses the smallest score of a grade first", () => {
    expect(samplePieceIds(library(), 4)).toContain("piece-3");
  });

  it("reaches the largest scores of a grade as more are chosen", () => {
    expect(samplePieceIds(library(), 10)).toContain("piece-0");
  });

  describe("within a large grade", () => {
    const pieces = Array.from({ length: 100 }, (_, size) => ({
      pieceId: `piece-${size}`,
      grade: 1,
      size,
    }));

    it("chooses more short pieces than long ones", () => {
      const sizes = samplePieceIds(pieces, 10).map((id) =>
        Number(id.slice("piece-".length)),
      );
      expect(sizes.filter((size) => size < 50).length).toBeGreaterThan(6);
    });

    it("still chooses some long pieces", () => {
      const sizes = samplePieceIds(pieces, 10).map((id) =>
        Number(id.slice("piece-".length)),
      );
      expect(sizes.some((size) => size >= 75)).toBe(true);
    });
  });
});
