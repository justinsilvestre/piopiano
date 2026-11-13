import { range } from "#core/basics.ts";
import type { Piece } from "#state/library/piece.ts";
import { openedAt, piece } from "#state/library/pieceFixtures.ts";
import * as Suggestions from "#state/library/suggestions.ts";
import { learn } from "#state/progress/attemptFixtures.ts";
import * as PieceProgress from "#state/progress/pieceProgress.ts";

/** Pieces "P0" to "P9", all at Grade 3. */
const tenPieces: Piece[] = range(0, 9).map((number) => piece(`P${number}`));

/** Lookups for the given day, where each piece has the grade paired with it and the pieces with the given ids are practiced. */
function lookups(
  day: number,
  graded: readonly (readonly [Piece, number])[],
  practiced: readonly string[],
): Suggestions.Lookups {
  return {
    grades: new Map(
      graded.map(([each, grade]) => [
        each.id,
        { grade, harderPassage: undefined },
      ]),
    ),
    progress: PieceProgress.byPiece(
      practiced.map((pieceId) => learn(pieceId, 0.5)),
    ),
    day,
  };
}

function atGrade(
  grade: number,
  pieces: readonly Piece[],
): (readonly [Piece, number])[] {
  return pieces.map((each) => [each, grade] as const);
}

function ids(pieces: readonly Piece[]): string[] {
  return pieces.map((each) => each.id);
}

describe("Library.Suggestions.suggest", () => {
  describe("when choosing pieces", () => {
    it("leaves out practiced pieces", () => {
      expect(
        ids(
          Suggestions.suggest(
            lookups(1, atGrade(3, [piece("A"), piece("B")]), ["a"]),
            3,
            [piece("A"), piece("B")],
          ),
        ),
      ).toEqual(["b"]);
    });

    it("takes pieces at the grade below", () => {
      expect(
        ids(
          Suggestions.suggest(lookups(1, atGrade(2, [piece("A")]), []), 3, [
            piece("A"),
          ]),
        ),
      ).toEqual(["a"]);
    });

    it("leaves out pieces two grades below", () => {
      expect(
        Suggestions.suggest(lookups(1, atGrade(1, [piece("A")]), []), 3, [
          piece("A"),
        ]),
      ).toEqual([]);
    });

    it("leaves out pieces above the grade", () => {
      expect(
        Suggestions.suggest(lookups(1, atGrade(4, [piece("A")]), []), 3, [
          piece("A"),
        ]),
      ).toEqual([]);
    });

    it("leaves out pieces whose grade is not known", () => {
      expect(Suggestions.suggest(lookups(1, [], []), 3, [piece("A")])).toEqual(
        [],
      );
    });

    it("suggests five pieces at most", () => {
      expect(
        Suggestions.suggest(lookups(1, atGrade(3, tenPieces), []), 3, tenPieces)
          .length,
      ).toEqual(5);
    });
  });

  describe("when ordering pieces", () => {
    it("puts opened pieces first, the most recently opened first", () => {
      const opened = [
        openedAt(100, piece("Early")),
        openedAt(200, piece("Late")),
      ];
      const pieces = [...tenPieces, ...opened];
      expect(
        ids(
          Suggestions.suggest(lookups(1, atGrade(3, pieces), []), 3, pieces),
        ).slice(0, 2),
      ).toEqual(["late", "early"]);
    });

    it("gives the same order whatever order the pieces come in", () => {
      expect(
        Suggestions.suggest(
          lookups(1, atGrade(3, tenPieces), []),
          3,
          [...tenPieces].reverse(),
        ),
      ).toEqual(
        Suggestions.suggest(
          lookups(1, atGrade(3, tenPieces), []),
          3,
          tenPieces,
        ),
      );
    });

    it("gives another order on another day", () => {
      expect(
        Suggestions.suggest(
          lookups(2, atGrade(3, tenPieces), []),
          3,
          tenPieces,
        ),
      ).not.toEqual(
        Suggestions.suggest(
          lookups(1, atGrade(3, tenPieces), []),
          3,
          tenPieces,
        ),
      );
    });
  });
});
