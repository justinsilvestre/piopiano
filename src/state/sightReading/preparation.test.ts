import * as PieceIndex from "#state/sightReading/pieceIndex.ts";
import * as Preparation from "#state/sightReading/preparation.ts";

function analysedBy(
  analyserVersion: number,
  pieceId: string,
): PieceIndex.PieceIndex {
  return PieceIndex.withoutExcerpts(pieceId, analyserVersion);
}

const own = { id: "own", isBuiltIn: false };

const builtIn = { id: "built", isBuiltIn: true };

function nothingShipped(_pieceId: string): boolean {
  return false;
}

describe("SightReading.Preparation", () => {
  describe("waitingCount", () => {
    it("counts a piece with no analysis", () => {
      expect(
        Preparation.waitingCount("OwnAndBuiltIn", () => false, [own, builtIn]),
      ).toEqual(2);
    });

    it("does not count an analysed piece", () => {
      expect(
        Preparation.waitingCount("OwnAndBuiltIn", (id) => id === "own", [own]),
      ).toEqual(0);
    });

    it("leaves out built-in pieces when only own pieces are used", () => {
      expect(
        Preparation.waitingCount("OwnPieces", () => false, [own, builtIn]),
      ).toEqual(1);
    });
  });

  describe("isAnalysed", () => {
    it("counts a piece whose analysis is shipped", () => {
      expect(
        Preparation.isAnalysed((id) => id === "built", new Map(), "built"),
      ).toEqual(true);
    });

    it("counts a piece with a current analysis on the device", () => {
      expect(
        Preparation.isAnalysed(
          nothingShipped,
          new Map([["own", analysedBy(PieceIndex.version, "own")]]),
          "own",
        ),
      ).toEqual(true);
    });

    it("does not count a piece whose analysis on the device is out of date", () => {
      expect(
        Preparation.isAnalysed(
          nothingShipped,
          new Map([["own", analysedBy(PieceIndex.version - 1, "own")]]),
          "own",
        ),
      ).toEqual(false);
    });
  });
});
