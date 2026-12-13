import { hintLabel } from "#view/page/PieceHints.tsx";

describe("Page.PieceHints", () => {
  describe("hintLabel", () => {
    it("names the hand and its target notes", () => {
      expect(
        hintLabel("RightHand", {
          targets: [64],
          held: [],
          otherHandHeld: [],
          growsUpward: false,
        }),
      ).toEqual("Right hand: E4");
    });

    it("adds the notes shown as held for the other hand", () => {
      expect(
        hintLabel("RightHand", {
          targets: [64],
          held: [],
          otherHandHeld: [62],
          growsUpward: false,
        }),
      ).toEqual("Right hand: E4. Held for the left hand: D4");
    });

    it("leaves out notes held for the other hand outside the hint", () => {
      expect(
        hintLabel("RightHand", {
          targets: [64],
          held: [],
          otherHandHeld: [50],
          growsUpward: false,
        }),
      ).toEqual("Right hand: E4");
    });
  });
});
