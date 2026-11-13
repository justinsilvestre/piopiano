import * as D from "#core/decode.ts";
import * as ExerciseIndex from "#state/sightReading/exerciseIndex.ts";
import * as PatternSet from "#state/sightReading/patternSet.ts";
import type { PieceIndex } from "#state/sightReading/pieceIndex.ts";

/**
 * A piece with one excerpt at measures 0 to 3 that fits the given levels.
 */
function pieceFitting(pieceId: string, levels: readonly number[]): PieceIndex {
  return {
    pieceId,
    analyserVersion: 0,
    grade: undefined,
    excerpts: [
      {
        firstMeasure: 0,
        lastMeasure: 3,
        tempoBpm: 100,
        fits: levels.map((level) => ({
          level,
          adaptations: [],
          patterns: PatternSet.fromIds(["time-4-4"]),
        })),
      },
    ],
  };
}

function pieceIdsAt(
  level: number,
  index: ExerciseIndex.ExerciseIndex,
): string[] {
  return ExerciseIndex.atLevel(level, index).map((entry) => entry.pieceId);
}

const shipped =
  '{"analyserVersion":7,"pieces":[["minuet",[[0,3,100,12,0,1,0]]],["waltz",[[2,9,120,4,0,1,0]]]]}';

describe("SightReading.ExerciseIndex", () => {
  describe("fromPieces", () => {
    it("lists an excerpt at a level it fits", () => {
      expect(
        pieceIdsAt(
          2,
          ExerciseIndex.fromPieces([
            pieceFitting("a", [1, 2]),
            pieceFitting("b", [3]),
          ]),
        ),
      ).toEqual(["a"]);
    });

    it("lists every way an excerpt fits a level, marking those after the first as alternatives", () => {
      expect(
        ExerciseIndex.atLevel(
          1,
          ExerciseIndex.fromPieces([pieceFitting("a", [1, 1])]),
        ).map((entry) => entry.isAlternative),
      ).toEqual([false, true]);
    });

    it("leaves an excerpt out of a level it does not fit", () => {
      expect(
        pieceIdsAt(3, ExerciseIndex.fromPieces([pieceFitting("a", [1, 2])])),
      ).toEqual([]);
    });
  });

  it("union lists the entries of both indexes, the first index's first", () => {
    expect(
      pieceIdsAt(
        1,
        ExerciseIndex.union(
          ExerciseIndex.fromPieces([pieceFitting("a", [1])]),
          ExerciseIndex.fromPieces([pieceFitting("b", [1])]),
        ),
      ),
    ).toEqual(["a", "b"]);
  });

  describe("shippedDecoder", () => {
    it("reads the analyser version", () => {
      const result = D.decodeString(ExerciseIndex.shippedDecoder, shipped);
      expect(result.ok && result.value.analyserVersion).toEqual(7);
    });

    it("lists each piece's excerpts by level", () => {
      const result = D.decodeString(ExerciseIndex.shippedDecoder, shipped);
      expect(result.ok && pieceIdsAt(2, result.value.index)).toEqual([
        "minuet",
        "waltz",
      ]);
    });

    it("keeps an excerpt's measures", () => {
      const result = D.decodeString(ExerciseIndex.shippedDecoder, shipped);
      expect(
        result.ok &&
          ExerciseIndex.atLevel(2, result.value.index).map((entry) => [
            entry.firstMeasure,
            entry.lastMeasure,
          ]),
      ).toEqual([
        [0, 3],
        [2, 9],
      ]);
    });
  });
});
