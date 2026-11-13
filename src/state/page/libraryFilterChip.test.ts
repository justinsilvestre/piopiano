import type { Selection } from "#state/library/facets.ts";
import * as Facets from "#state/library/facets.ts";
import * as Chip from "#state/page/libraryFilterChip.ts";
import * as PieceGrade from "#state/sightReading/pieceGrade.ts";

const none: Selection = Facets.none;

describe("Page.LibraryFilterChip", () => {
  describe("choose", () => {
    it("selects a chip", () => {
      expect(
        Chip.choose({ kind: "PeriodChip", value: "Romantic" }, none),
      ).toEqual({ ...none, period: "Romantic" });
    });

    it("clears a chip that is already selected", () => {
      expect(
        Chip.choose(
          { kind: "PeriodChip", value: "Romantic" },
          { ...none, period: "Romantic" },
        ),
      ).toEqual(none);
    });

    it("replaces the choice in the same facet", () => {
      expect(
        Chip.choose({ kind: "GradeChip", value: 4 }, { ...none, grade: 2 })
          .grade,
      ).toEqual(4);
    });

    it("keeps the choices in other facets", () => {
      expect(
        Chip.choose(
          { kind: "GradeChip", value: 4 },
          { ...none, period: "Baroque" },
        ).period,
      ).toEqual("Baroque");
    });

    it("stops leaving out harder passages when the grade is cleared", () => {
      expect(
        Chip.choose(
          { kind: "GradeChip", value: 4 },
          { ...none, grade: 4, leaveOutHarderPassages: true },
        ),
      ).toEqual(none);
    });

    it("keeps leaving out harder passages when the grade is replaced", () => {
      expect(
        Chip.choose(
          { kind: "GradeChip", value: 5 },
          { ...none, grade: 4, leaveOutHarderPassages: true },
        ).leaveOutHarderPassages,
      ).toEqual(true);
    });

    it("clears the source with All", () => {
      expect(
        Chip.choose(
          { kind: "SourceChip", value: undefined },
          { ...none, source: "Yours" },
        ),
      ).toEqual(none);
    });

    it("leaves All selected when it is tapped again", () => {
      expect(
        Chip.choose({ kind: "SourceChip", value: undefined }, none),
      ).toEqual(none);
    });
  });

  describe("isChosen", () => {
    it("is true for All with no source chosen", () => {
      expect(
        Chip.isChosen({ kind: "SourceChip", value: undefined }, none),
      ).toEqual(true);
    });

    it("is false for another composer", () => {
      expect(
        Chip.isChosen(
          { kind: "ComposerChip", value: "Carl Czerny" },
          { ...none, composer: "Ann Lee" },
        ),
      ).toEqual(false);
    });
  });

  describe("label", () => {
    it("names the initial grade", () => {
      expect(Chip.label({ kind: "GradeChip", value: 0 })).toEqual("Initial");
    });

    it("names a grade by its number", () => {
      expect(Chip.label({ kind: "GradeChip", value: 3 })).toEqual("3");
    });

    it("names the grade beyond 8", () => {
      expect(
        Chip.label({ kind: "GradeChip", value: PieceGrade.beyond }),
      ).toEqual("Beyond 8");
    });

    it("names the built-in pieces", () => {
      expect(Chip.label({ kind: "SourceChip", value: "BuiltIn" })).toEqual(
        "Built in",
      );
    });
  });

  describe("facetLabel", () => {
    it("names a facet with no choice", () => {
      expect(Chip.facetLabel("PeriodFacet", none)).toEqual("Period");
    });

    it("names the pieces facet with no choice as All", () => {
      expect(Chip.facetLabel("SourceFacet", none)).toEqual("All");
    });

    it("names the chosen grade", () => {
      expect(Chip.facetLabel("GradeFacet", { ...none, grade: 4 })).toEqual(
        "Grade 4",
      );
    });

    it("names the chosen composer by family name", () => {
      expect(
        Chip.facetLabel("ComposerFacet", {
          ...none,
          composer: "Johann Sebastian Bach",
        }),
      ).toEqual("Bach");
    });
  });

  describe("summary", () => {
    it("counts pieces and collections", () => {
      expect(Chip.summary({ pieces: 38, collections: 9 })).toEqual(
        "38 pieces in 9 collections",
      );
    });

    it("uses the singular forms", () => {
      expect(Chip.summary({ pieces: 1, collections: 1 })).toEqual(
        "1 piece in 1 collection",
      );
    });

    it("leaves out no collections", () => {
      expect(Chip.summary({ pieces: 5, collections: 0 })).toEqual("5 pieces");
    });

    it("separates thousands", () => {
      expect(Chip.summary({ pieces: 1008, collections: 0 })).toEqual(
        "1,008 pieces",
      );
    });
  });

  describe("showLabel", () => {
    it("says how many pieces match", () => {
      expect(Chip.showLabel(38)).toEqual("Show 38 pieces");
    });

    it("uses the singular form", () => {
      expect(Chip.showLabel(1)).toEqual("Show 1 piece");
    });
  });

  describe("accessibleName", () => {
    it("adds the count of pieces to the chip's words", () => {
      expect(Chip.accessibleName("Romantic", 306)).toEqual(
        "Romantic, 306 pieces",
      );
    });

    it("uses the singular form", () => {
      expect(Chip.accessibleName("Initial", 1)).toEqual("Initial, 1 piece");
    });
  });

  describe("thousands", () => {
    it("leaves small numbers alone", () => {
      expect(Chip.thousands(999)).toEqual("999");
    });

    it("separates every three digits", () => {
      expect(Chip.thousands(1234567)).toEqual("1,234,567");
    });
  });

  describe("shortName", () => {
    it("is the family name", () => {
      expect(Chip.shortName("Johann Sebastian Bach")).toEqual("Bach");
    });

    it("is the whole name when it is not a person's", () => {
      expect(Chip.shortName("Traditional")).toEqual("Traditional");
    });
  });

  describe("composerLabels", () => {
    it("names composers by family name", () => {
      expect(
        Chip.composerLabels(["Johann Sebastian Bach", "Edvard Grieg"]),
      ).toEqual(["Bach", "Grieg"]);
    });

    it("lists composers who share a family name in full", () => {
      expect(
        Chip.composerLabels([
          "Johann Sebastian Bach",
          "Carl Philipp Emanuel Bach",
          "Edvard Grieg",
        ]),
      ).toEqual([
        "Bach, Johann Sebastian",
        "Bach, Carl Philipp Emanuel",
        "Grieg",
      ]);
    });
  });
});
