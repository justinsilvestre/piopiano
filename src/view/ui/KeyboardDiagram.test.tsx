// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { KeyboardDiagram } from "#view/ui/KeyboardDiagram.tsx";

describe("Ui.KeyboardDiagram", () => {
  describe("when a key is held for the other hand", () => {
    it("gives that key the other hand's mark", () => {
      const { container } = render(
        <KeyboardDiagram
          config={{
            targets: [64],
            held: [],
            otherHandHeld: [62],
            growsUpward: false,
          }}
        />,
      );
      expect(container.querySelectorAll(".key-other-hand").length).toEqual(1);
    });

    it("does not mark that key as wrong", () => {
      const { container } = render(
        <KeyboardDiagram
          config={{
            targets: [64],
            held: [],
            otherHandHeld: [62],
            growsUpward: false,
          }}
        />,
      );
      expect(container.querySelectorAll(".key-wrong").length).toEqual(0);
    });
  });
});
