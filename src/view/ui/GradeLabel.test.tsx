// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { GradeLabelInline } from "#view/ui/GradeLabel.tsx";

describe("Ui.GradeLabel", () => {
  describe("inline", () => {
    it("shows the grade and the harder passage's grade on one line", () => {
      render(
        <GradeLabelInline
          pieceGrade={{
            grade: 3,
            harderPassage: {
              grade: 4,
              firstMeasure: 0,
              lastMeasure: 3,
              reasons: [],
            },
          }}
        />,
      );
      expect(screen.getByText("Grade 3 (parts at 4)")).toBeTruthy();
    });
  });
});
