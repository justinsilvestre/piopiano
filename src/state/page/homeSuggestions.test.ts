import { gradeInUse, gradeOptions } from "#state/page/homeSuggestions.ts";

describe("Page.HomeSuggestions", () => {
  describe("gradeOptions", () => {
    it("offers the worked-out grade first", () => {
      expect(gradeOptions(3)[0]).toEqual([
        "Match my playing (Grade 3)",
        { kind: "WorkedOut" },
      ]);
    });

    it("offers every grade from Initial to Beyond 8 after it", () => {
      expect(
        gradeOptions(3)
          .slice(1)
          .map(([label]) => label),
      ).toEqual([
        "Initial",
        "Grade 1",
        "Grade 2",
        "Grade 3",
        "Grade 4",
        "Grade 5",
        "Grade 6",
        "Grade 7",
        "Grade 8",
        "Beyond 8",
      ]);
    });
  });

  describe("gradeInUse", () => {
    it("takes the worked-out grade when the grade is worked out", () => {
      expect(gradeInUse({ kind: "WorkedOut" }, { grade: 4 })).toEqual(4);
    });

    it("takes the chosen grade when the user chose one", () => {
      expect(
        gradeInUse({ kind: "ChosenGrade", value: 2 }, { grade: 4 }),
      ).toEqual(2);
    });
  });
});
