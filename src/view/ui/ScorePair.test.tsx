// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { ScorePairSideBySide } from "#view/ui/ScorePair.tsx";

describe("Ui.ScorePair", () => {
  describe("sideBySide", () => {
    it("shows one score when Perform vouches for Learn", () => {
      const { container } = render(
        <ScorePairSideBySide
          scores={{
            learn: undefined,
            perform: { percent: 0.9, perfect: false },
          }}
        />,
      );
      expect(container.querySelectorAll(".score-item")).toHaveLength(1);
    });
  });
});
