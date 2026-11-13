import * as KeyboardDiagram from "#state/ui/keyboardDiagram.ts";

/** The width of a diagram with a given number of white keys, including its border. */
function widthOf(whiteKeys: number): number {
  return whiteKeys * 12 + 2;
}

describe("Ui.KeyboardDiagram", () => {
  describe("width", () => {
    it("spans only the group of black keys around a single E, from C to E", () => {
      expect(
        KeyboardDiagram.width({ targets: [52], held: [], growsUpward: true }),
      ).toBeCloseTo(widthOf(3), 2);
    });

    it("spans only the group of black keys around a single A, from F to B", () => {
      expect(
        KeyboardDiagram.width({ targets: [57], held: [], growsUpward: true }),
      ).toBeCloseTo(widthOf(4), 2);
    });

    it("spans every group a chord reaches into", () => {
      expect(
        KeyboardDiagram.width({
          targets: [64, 67, 71],
          held: [],
          growsUpward: true,
        }),
      ).toBeCloseTo(widthOf(7), 2);
    });
  });

  describe("when a diagram may not grow upward", () => {
    it("keeps its width when a key above its range is held", () => {
      expect(
        KeyboardDiagram.width({
          targets: [52],
          held: [57],
          growsUpward: false,
        }),
      ).toBeCloseTo(widthOf(3), 2);
    });

    it("reports a held key above its range", () => {
      expect(
        KeyboardDiagram.isHeldAbove({
          targets: [52],
          held: [57],
          growsUpward: false,
        }),
      ).toEqual(true);
    });

    it("does not report a held key it already shows", () => {
      expect(
        KeyboardDiagram.isHeldAbove({
          targets: [52],
          held: [50],
          growsUpward: false,
        }),
      ).toEqual(false);
    });
  });

  describe("growthLeft", () => {
    it("is the width of the keys added below the targets' own range for a low held key", () => {
      expect(
        KeyboardDiagram.growthLeft({
          targets: [52],
          held: [45],
          growsUpward: true,
        }),
      ).toBeCloseTo(4 * 12, 2);
    });

    it("is zero when no held key lies below that range", () => {
      expect(
        KeyboardDiagram.growthLeft({
          targets: [52],
          held: [50, 62],
          growsUpward: true,
        }),
      ).toBeCloseTo(0, 2);
    });
  });
});
