import * as PieceGrade from "#state/sightReading/pieceGrade.ts";
import * as GradeLabel from "#state/ui/gradeLabel.ts";

describe("Ui.GradeLabel", () => {
  describe("partsText", () => {
    it("names a numbered grade by its number", () => {
      expect(GradeLabel.partsText(2)).toEqual("(parts at 2)");
    });

    it("names the lowest grade Initial", () => {
      expect(GradeLabel.partsText(0)).toEqual("(parts at Initial)");
    });

    it("names the grade beyond Grade 8", () => {
      expect(GradeLabel.partsText(PieceGrade.beyond)).toEqual(
        "(parts at Beyond 8)",
      );
    });
  });

  describe("inlineText", () => {
    it("says the grade is being worked out when it is unknown", () => {
      expect(GradeLabel.inlineText(undefined)).toEqual("Working out grade");
    });

    it("gives the grade alone when no passage is much harder", () => {
      expect(
        GradeLabel.inlineText({ grade: 3, harderPassage: undefined }),
      ).toEqual("Grade 3");
    });

    it("adds the harder passage's grade after the grade", () => {
      expect(
        GradeLabel.inlineText({
          grade: 3,
          harderPassage: {
            grade: 5,
            firstMeasure: 0,
            lastMeasure: 3,
            reasons: [],
          },
        }),
      ).toEqual("Grade 3 (parts at 5)");
    });
  });
});
