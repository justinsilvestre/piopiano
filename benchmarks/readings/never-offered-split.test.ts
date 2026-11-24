import { describe, expect, it } from "vitest";
import { isOfferedNearby } from "./never-offered-split";

const label = { onset: 0, end: 4 };
const beat = 1;

describe("isOfferedNearby", () => {
  describe("for a stretch half a beat before the experts change chord", () => {
    const stretch = { onset: 3.5, end: 4 };

    it("is true when the chord is offered just after the change", () => {
      expect(
        isOfferedNearby(stretch, label, beat, [{ onset: 4, end: 4.5 }]),
      ).toBe(true);
    });

    it("is false when the chord is offered two beats away", () => {
      expect(
        isOfferedNearby(stretch, label, beat, [{ onset: 6, end: 6.5 }]),
      ).toBe(false);
    });
  });

  it("is false for a stretch in the middle of a long label", () => {
    expect(
      isOfferedNearby({ onset: 3, end: 4 }, { onset: 0, end: 8 }, beat, [
        { onset: 4.5, end: 5 },
      ]),
    ).toBe(false);
  });

  it("is false where the engine offers the chord nowhere", () => {
    expect(isOfferedNearby({ onset: 3.5, end: 4 }, label, beat, [])).toBe(
      false,
    );
  });

  it("is true when the chord is offered earlier in the same label, within a beat of the stretch", () => {
    expect(
      isOfferedNearby({ onset: 1, end: 1.5 }, label, beat, [
        { onset: 0.5, end: 1 },
      ]),
    ).toBe(true);
  });

  it("is false when the chord is offered next to the label but more than a beat from the stretch", () => {
    expect(
      isOfferedNearby({ onset: 0, end: 0.5 }, label, beat, [
        { onset: -3, end: -2.5 },
      ]),
    ).toBe(false);
  });
});
