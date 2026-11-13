import {
  articulated,
  handRest,
  inTime,
  note,
  resting,
  step,
  valued,
} from "#state/fixtures.ts";

describe("Fixtures", () => {
  describe("note", () => {
    it("spells a black key with a sharp", () => {
      expect(note("RightHand", 66).spelling).toEqual({ letter: "F", alter: 1 });
    });
  });

  describe("valued", () => {
    it("lasts as long as its value and dots", () => {
      expect(
        Math.abs(valued("Half", 1, "RightHand", 60).durationWholeNotes - 0.75),
      ).toBeLessThanOrEqual(1.0e-9);
    });
  });

  describe("articulated", () => {
    it("carries its articulations", () => {
      expect(articulated(["Staccato"], "RightHand", 60).articulations).toEqual([
        "Staccato",
      ]);
    });
  });

  describe("resting", () => {
    it("holds the given rests and no notes", () => {
      const given = resting(0, 0, [handRest("LeftHand", "Half")]);
      expect([
        given.notes,
        given.rests.map((rest) => rest.durationWholeNotes),
      ]).toEqual([[], [0.5]]);
    });
  });

  describe("inTime", () => {
    it("sets the beat length from the time signature", () => {
      expect(
        Math.abs(inTime(6, 8, step(0, 0, [])).beatLength - 0.125),
      ).toBeLessThanOrEqual(1.0e-9);
    });
  });
});
