import * as D from "#core/decode.ts";
import { ok } from "#core/result.ts";
import * as HomeList from "#state/library/homeList.ts";
import type { Piece } from "#state/library/piece.ts";
import type { Attempt } from "#state/progress/attempt.ts";
import {
  atDay,
  learn,
  onSection,
  perform,
} from "#state/progress/attemptFixtures.ts";
import * as PieceProgress from "#state/progress/pieceProgress.ts";

/** A piece with the given title, its id the title in lower case, last opened on the given millisecond. */
function piece(title: string, lastOpenedAt: number): Piece {
  return {
    id: title.toLowerCase(),
    title,
    composer: "",
    arranger: "",
    genre: undefined,
    period: undefined,
    fileName: "",
    musicXml: "",
    chosenKey: undefined,
    filledByAssistant: [],
    addedAt: 0,
    lastOpenedAt,
    edition: undefined,
  };
}

function titles(
  arranged: Readonly<{ list: HomeList.HomeList; pieces: readonly Piece[] }>,
): string[] {
  return arranged.pieces.map((arrangedPiece) => arrangedPiece.title);
}

function perfectLearn(pieceId: string): Attempt {
  return { ...learn(pieceId, 1), wrongNotes: 0 };
}

describe("Library.HomeList", () => {
  describe("decoder", () => {
    it("reads back every list", () => {
      expect(
        HomeList.all.map((homeList) =>
          D.decodeValue(HomeList.decoder, HomeList.encode(homeList)),
        ),
      ).toEqual(HomeList.all.map((homeList) => ok(homeList)));
    });

    it("fails on an unknown list", () => {
      expect(D.decodeString(HomeList.decoder, '"other"').ok).toEqual(false);
    });
  });

  it("labels every list", () => {
    expect(HomeList.all.map(HomeList.label)).toEqual([
      "Recently practiced",
      "Recently opened",
      "Best scores",
    ]);
  });

  describe("arrange", () => {
    describe("for recently practiced", () => {
      it("lists the practiced pieces, latest practice first", () => {
        expect(
          titles(
            HomeList.arrange(
              PieceProgress.byPiece([
                atDay(2, learn("a", 0.5)),
                atDay(5, learn("b", 0.5)),
              ]),
              "RecentlyPracticed",
              [piece("A", 9), piece("B", 9), piece("C", 9)],
            ),
          ),
        ).toEqual(["B", "A"]);
      });

      it("breaks ties by title, ignoring case", () => {
        expect(
          titles(
            HomeList.arrange(
              PieceProgress.byPiece([learn("b", 0.5), learn("a", 0.5)]),
              "RecentlyPracticed",
              [piece("b", 0), piece("A", 0)],
            ),
          ),
        ).toEqual(["A", "b"]);
      });

      it("falls back to recently opened when nothing was practiced", () => {
        expect(
          HomeList.arrange(PieceProgress.byPiece([]), "RecentlyPracticed", [
            piece("A", 9),
          ]).list,
        ).toEqual("RecentlyOpened");
      });
    });

    describe("for recently opened", () => {
      it("lists the opened pieces, latest first", () => {
        expect(
          titles(
            HomeList.arrange(PieceProgress.byPiece([]), "RecentlyOpened", [
              piece("A", 3),
              piece("B", 0),
              piece("C", 7),
            ]),
          ),
        ).toEqual(["C", "A"]);
      });

      it("is empty when nothing was opened", () => {
        expect(
          titles(
            HomeList.arrange(PieceProgress.byPiece([]), "RecentlyOpened", [
              piece("A", 0),
            ]),
          ),
        ).toEqual([]);
      });
    });

    describe("for best scores", () => {
      it("lists the pieces with a score, highest first", () => {
        expect(
          titles(
            HomeList.arrange(
              PieceProgress.byPiece([
                learn("a", 0.5),
                learn("b", 0.9),
                onSection("s", learn("c", 0.5)),
              ]),
              "BestScores",
              [piece("A", 9), piece("B", 9), piece("C", 9)],
            ),
          ),
        ).toEqual(["B", "A"]);
      });

      it("puts a perfect score before an equal one that is not", () => {
        expect(
          titles(
            HomeList.arrange(
              PieceProgress.byPiece([learn("a", 1), perfectLearn("b")]),
              "BestScores",
              [piece("A", 0), piece("B", 0)],
            ),
          ),
        ).toEqual(["B", "A"]);
      });

      it("puts a Perform score before an equal Learn score", () => {
        expect(
          titles(
            HomeList.arrange(
              PieceProgress.byPiece([learn("a", 0.9), perform("b", 0.9)]),
              "BestScores",
              [piece("A", 0), piece("B", 0)],
            ),
          ),
        ).toEqual(["B", "A"]);
      });

      it("puts the score reached most recently first among equals", () => {
        expect(
          titles(
            HomeList.arrange(
              PieceProgress.byPiece([
                atDay(2, learn("a", 0.9)),
                atDay(4, learn("b", 0.9)),
              ]),
              "BestScores",
              [piece("A", 0), piece("B", 0)],
            ),
          ),
        ).toEqual(["B", "A"]);
      });

      it("says the list was used", () => {
        expect(
          HomeList.arrange(
            PieceProgress.byPiece([learn("a", 0.9)]),
            "BestScores",
            [piece("A", 0)],
          ).list,
        ).toEqual("BestScores");
      });
    });
  });
});
