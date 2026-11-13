import { by, piece } from "#state/library/pieceFixtures.ts";
import * as PiecePreview from "#state/page/libraryPiecePreview.ts";

describe("Page.LibraryPiecePreview", () => {
  describe("byline", () => {
    it("names the composer before the grade", () => {
      expect(
        PiecePreview.byline(
          true,
          { grade: 3, harderPassage: undefined },
          by("Robert Schumann", piece("Melody")),
        ),
      ).toEqual("Robert Schumann · Grade 3");
    });

    it("leaves out the composer the collection is credited to", () => {
      expect(
        PiecePreview.byline(
          false,
          { grade: 3, harderPassage: undefined },
          by("Robert Schumann", piece("Melody")),
        ),
      ).toEqual("Grade 3");
    });

    it("gives only the grade for a piece without a composer", () => {
      expect(
        PiecePreview.byline(
          true,
          { grade: 0, harderPassage: undefined },
          piece("Melody"),
        ),
      ).toEqual("Initial");
    });
  });
});
