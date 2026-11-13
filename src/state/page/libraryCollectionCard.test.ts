import * as CollectionCard from "#state/page/libraryCollectionCard.ts";

describe("Page.LibraryCollectionCard", () => {
  describe("gradeRange", () => {
    it("spans the easiest to the hardest grade", () => {
      expect(CollectionCard.gradeRange([2, 0, 4])).toEqual(
        "Initial to Grade 4",
      );
    });

    it("names one grade when all are the same", () => {
      expect(CollectionCard.gradeRange([3, 3])).toEqual("Grade 3");
    });

    it("gives nothing when no grade is known", () => {
      expect(CollectionCard.gradeRange([])).toEqual(undefined);
    });
  });

  describe("genresText", () => {
    it("lists the genres", () => {
      expect(CollectionCard.genresText(["Folk", "Classical"])).toEqual(
        "Folk, Classical",
      );
    });

    it("gives nothing when no genre is known", () => {
      expect(CollectionCard.genresText([])).toEqual(undefined);
    });
  });

  describe("progressText", () => {
    describe("with nothing chosen", () => {
      it("counts the pieces and those practiced", () => {
        expect(
          CollectionCard.progressText(false, {
            total: 19,
            matching: 19,
            practiced: 4,
          }),
        ).toEqual("19 pieces · 4 practiced");
      });

      it("says not started before any is practiced", () => {
        expect(
          CollectionCard.progressText(false, {
            total: 28,
            matching: 28,
            practiced: 0,
          }),
        ).toEqual("28 pieces · not started");
      });
    });

    describe("with chips chosen", () => {
      it("counts the matching pieces out of all", () => {
        expect(
          CollectionCard.progressText(true, {
            total: 19,
            matching: 5,
            practiced: 1,
          }),
        ).toEqual("5 of 19 match · 1 practiced");
      });

      it("says none practiced before any match is practiced", () => {
        expect(
          CollectionCard.progressText(true, {
            total: 19,
            matching: 5,
            practiced: 0,
          }),
        ).toEqual("5 of 19 match · none practiced");
      });
    });
  });

  describe("moreText", () => {
    it("counts the pieces after the previews", () => {
      expect(
        CollectionCard.moreText(
          false,
          { total: 19, matching: 19, practiced: 0 },
          3,
        ),
      ).toEqual("Open collection (16 more)");
    });

    it("opens the collection plainly when every piece is previewed", () => {
      expect(
        CollectionCard.moreText(
          false,
          { total: 2, matching: 2, practiced: 0 },
          2,
        ),
      ).toEqual("Open collection");
    });

    it("counts the other matches when chips are chosen", () => {
      expect(
        CollectionCard.moreText(
          true,
          { total: 19, matching: 6, practiced: 0 },
          3,
        ),
      ).toEqual("Show the 3 other matches");
    });

    it("names a single other match", () => {
      expect(
        CollectionCard.moreText(
          true,
          { total: 19, matching: 4, practiced: 0 },
          3,
        ),
      ).toEqual("Show the other match");
    });
  });
});
