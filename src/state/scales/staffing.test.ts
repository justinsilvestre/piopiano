import type { Pitch } from "#state/scales/pitches.ts";
import * as Staffing from "#state/scales/staffing.ts";
import type { Letter } from "#state/score/key.ts";

function natural(letter: Letter, octave: number): Pitch {
  return { spelling: { letter, alteration: 0 }, octave };
}

describe("Scales.Staffing.forMeasures", () => {
  describe("for the right hand", () => {
    it("writes notes around middle C in the treble clef without an octave sign", () => {
      expect(
        Staffing.forMeasures("RightHand", [[natural("C", 4), natural("C", 5)]]),
      ).toEqual([{ clef: "Treble", octaveShift: 0 }]);
    });

    it("writes a note on three leger lines above the staff without an octave sign", () => {
      expect(
        Staffing.forMeasures("RightHand", [[natural("G", 5), natural("E", 6)]]),
      ).toEqual([{ clef: "Treble", octaveShift: 0 }]);
    });

    it("writes a note beyond three leger lines above the staff under an 8va sign", () => {
      expect(
        Staffing.forMeasures("RightHand", [[natural("G", 5), natural("G", 6)]]),
      ).toEqual([{ clef: "Treble", octaveShift: 1 }]);
    });

    it("chooses for each measure separately", () => {
      expect(
        Staffing.forMeasures("RightHand", [
          [natural("C", 7)],
          [natural("C", 5)],
        ]).map((staffing) => staffing.octaveShift),
      ).toEqual([1, 0]);
    });

    it("writes notes far below the treble staff in the bass clef rather than under an 8vb sign", () => {
      expect(
        Staffing.forMeasures("RightHand", [[natural("G", 2), natural("C", 4)]]),
      ).toEqual([{ clef: "Bass", octaveShift: 0 }]);
    });

    it("writes notes far below the bass staff under an 8vb sign", () => {
      expect(
        Staffing.forMeasures("RightHand", [[natural("C", 1), natural("C", 2)]]),
      ).toEqual([{ clef: "Bass", octaveShift: -1 }]);
    });

    it("keeps the bass clef on the way up until the notes no longer fit it", () => {
      expect(
        Staffing.forMeasures("RightHand", [
          [natural("G", 2), natural("C", 3)],
          [natural("C", 4), natural("A", 4)],
          [natural("C", 5), natural("C", 6)],
        ]).map((staffing) => staffing.clef),
      ).toEqual(["Bass", "Bass", "Treble"]);
    });
  });

  describe("for the left hand", () => {
    it("writes a note beyond three leger lines below the staff under an 8vb sign", () => {
      expect(
        Staffing.forMeasures("LeftHand", [[natural("C", 1), natural("C", 2)]]),
      ).toEqual([{ clef: "Bass", octaveShift: -1 }]);
    });

    it("writes notes far above the bass staff in the treble clef rather than under an 8va sign", () => {
      expect(
        Staffing.forMeasures("LeftHand", [[natural("C", 4), natural("C", 5)]]),
      ).toEqual([{ clef: "Treble", octaveShift: 0 }]);
    });

    it("writes notes far above the treble staff under an 8va sign", () => {
      expect(
        Staffing.forMeasures("LeftHand", [[natural("C", 6), natural("C", 7)]]),
      ).toEqual([{ clef: "Treble", octaveShift: 1 }]);
    });

    it("keeps the treble clef while the notes fit it", () => {
      expect(
        Staffing.forMeasures("LeftHand", [
          [natural("C", 4), natural("C", 6)],
          [natural("C", 5), natural("A", 3)],
        ]).map((staffing) => staffing.clef),
      ).toEqual(["Treble", "Treble"]);
    });

    it("goes back to the bass clef when the notes no longer fit the treble clef", () => {
      expect(
        Staffing.forMeasures("LeftHand", [
          [natural("C", 4), natural("C", 6)],
          [natural("C", 3), natural("C", 2)],
        ]).map((staffing) => staffing.clef),
      ).toEqual(["Treble", "Bass"]);
    });
  });
});
