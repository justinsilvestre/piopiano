import * as Placement from "#state/sightReading/placement.ts";

describe("Placement", () => {
  describe("afterExercise", () => {
    describe("when the notes were right at the pass mark", () => {
      it("goes on to the next level", () => {
        expect(Placement.afterExercise(3, 0.7)).toEqual({
          kind: "ReadLevel",
          value: 4,
        });
      });
    });

    describe("when the notes were right just below the pass mark", () => {
      it("places the user at the level before", () => {
        expect(Placement.afterExercise(3, 0.69)).toEqual({
          kind: "PlacedAt",
          value: 2,
        });
      });
    });

    describe("when the first level went poorly", () => {
      it("places the user at the Initial level", () => {
        expect(Placement.afterExercise(0, 0.2)).toEqual({
          kind: "PlacedAt",
          value: 0,
        });
      });
    });

    describe("when the top level went well", () => {
      it("places the user at Level 8", () => {
        expect(Placement.afterExercise(8, 1)).toEqual({
          kind: "PlacedAt",
          value: 8,
        });
      });
    });
  });

  describe("whenNoneFits", () => {
    describe("when no exercise fits a level above the first", () => {
      it("places the user at the level before", () => {
        expect(Placement.whenNoneFits(5)).toEqual(4);
      });
    });

    describe("when no exercise fits the first level", () => {
      it("places the user at the Initial level", () => {
        expect(Placement.whenNoneFits(0)).toEqual(0);
      });
    });
  });
});
