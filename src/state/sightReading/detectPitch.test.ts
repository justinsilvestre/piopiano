import { note, step } from "#state/fixtures.ts";
import type { Clef } from "#state/score/notation.ts";
import type { Note, Step } from "#state/score/step.ts";
import * as DetectPitch from "#state/sightReading/detectPitch.ts";
import type { NoteRef } from "#state/sightReading/pattern.ts";
import * as Pattern from "#state/sightReading/pattern.ts";

describe("SightReading.DetectPitch, through Pattern.covers", () => {
  describe("accidentals", () => {
    it("covers the raised seventh of a minor key", () => {
      expect(Pattern.covers("accidentals", melody(aHarmonicMinor))).toEqual([
        ref(6, 68),
      ]);
    });

    it("covers the raised sixth of a minor key", () => {
      expect(Pattern.covers("accidentals", melody(aMelodicMinor))).toEqual([
        ref(5, 66),
        ref(6, 68),
      ]);
    });

    it("covers nothing for a sharp outside a major key", () => {
      expect(Pattern.covers("accidentals", melody(cMajorWithFSharp))).toEqual(
        [],
      );
    });

    it("covers nothing when no key stands out", () => {
      expect(
        Pattern.covers("accidentals", [
          step(0, 0, [note("RightHand", 60), note("RightHand", 61)]),
        ]),
      ).toEqual([]);
    });

    it("covers nothing when every note follows the key signature", () => {
      expect(
        Pattern.covers("accidentals", [
          inKey(1, step(0, 0, [note("RightHand", 66), note("RightHand", 67)])),
        ]),
      ).toEqual([]);
    });
  });

  describe("hand positions", () => {
    it("outside-five-finger-position covers the notes beyond the fifth above the first measure's lowest note", () => {
      expect(
        Pattern.covers(
          "outside-five-finger-position",
          melody([62, 60, 64, 65, 69, 67]),
        ),
      ).toEqual([ref(4, 69)]);
    });

    it("outside-five-finger-position covers nothing when each hand spans at most a fifth", () => {
      expect(
        Pattern.covers(
          "outside-five-finger-position",
          melody([64, 62, 60, 67]),
        ),
      ).toEqual([]);
    });
  });

  describe("leaps-beyond-a-fifth", () => {
    it("covers each note more than a fifth from the hand's previous note", () => {
      expect(
        Pattern.covers("leaps-beyond-a-fifth", [
          step(0, 0, [note("RightHand", 60)]),
          step(1, 0.25, [note("LeftHand", 48)]),
          step(2, 0.5, [note("RightHand", 72)]),
          step(3, 0.75, [note("RightHand", 74)]),
        ]),
      ).toEqual([ref(2, 72)]);
    });

    it("covers nothing for a leap of a fifth", () => {
      expect(
        Pattern.covers("leaps-beyond-a-fifth", melody([60, 67, 60])),
      ).toEqual([]);
    });
  });

  describe("leger-lines", () => {
    it("covers notes above or below the treble and bass staves' plain range", () => {
      expect(
        Pattern.covers("leger-lines", [
          step(0, 0, [
            note("RightHand", 84),
            note("RightHand", 72),
            note("LeftHand", 38),
            note("LeftHand", 48),
          ]),
          step(1, 0.25, [note("RightHand", 59), note("LeftHand", 62)]),
        ]),
      ).toEqual([ref(0, 38), ref(0, 84), ref(1, 59), ref(1, 62)]);
    });

    it("covers the A on the first leger line above the treble staff", () => {
      expect(
        Pattern.covers("leger-lines", [step(0, 0, [note("RightHand", 81)])]),
      ).toEqual([ref(0, 81)]);
    });

    it("covers the E on the first leger line below the bass staff", () => {
      expect(
        Pattern.covers("leger-lines", [step(0, 0, [note("LeftHand", 40)])]),
      ).toEqual([ref(0, 40)]);
    });

    it("covers nothing from middle C to the A above the treble staff, or from the E below the bass staff to middle C", () => {
      expect(
        Pattern.covers("leger-lines", [
          step(0, 0, [
            note("RightHand", 60),
            note("RightHand", 79),
            note("LeftHand", 41),
            note("LeftHand", 60),
          ]),
        ]),
      ).toEqual([]);
    });

    it("covers a note below the treble staff on a lower staff in treble clef", () => {
      expect(
        Pattern.covers("leger-lines", [
          underClefs("Treble", "Treble", step(0, 0, [note("LeftHand", 55)])),
        ]),
      ).toEqual([ref(0, 55)]);
    });

    it("covers a note above the bass staff on an upper staff in bass clef", () => {
      expect(
        Pattern.covers("leger-lines", [
          underClefs("Bass", "Bass", step(0, 0, [note("RightHand", 64)])),
        ]),
      ).toEqual([ref(0, 64)]);
    });

    it("covers nothing for middle C on a lower staff in treble clef", () => {
      expect(
        Pattern.covers("leger-lines", [
          underClefs("Treble", "Treble", step(0, 0, [note("LeftHand", 60)])),
        ]),
      ).toEqual([]);
    });

    it("covers nothing on a staff in a clef other than treble or bass", () => {
      expect(
        Pattern.covers("leger-lines", [
          underClefs("OtherClef", "Bass", step(0, 0, [note("RightHand", 40)])),
        ]),
      ).toEqual([]);
    });

    it("covers nothing for a note an octave sign brings onto the staff", () => {
      expect(
        Pattern.covers("leger-lines", [
          step(0, 0, [shifted(1, note("RightHand", 86))]),
        ]),
      ).toEqual([]);
    });
  });

  describe("chromatic-notes", () => {
    it("covers a sharp outside a major key", () => {
      expect(
        Pattern.covers("chromatic-notes", melody(cMajorWithFSharp)),
      ).toEqual([ref(3, 66)]);
    });

    it("covers nothing for the raised seventh of a minor key", () => {
      expect(Pattern.covers("chromatic-notes", melody(aHarmonicMinor))).toEqual(
        [],
      );
    });

    it("covers a natural on a letter the key signature sharpens", () => {
      expect(
        Pattern.covers(
          "chromatic-notes",
          melody(dMajorWithCNatural).map((each) => inKey(2, each)),
        ),
      ).toEqual([ref(6, 72)]);
    });

    it("covers every accidental when no key stands out", () => {
      expect(
        Pattern.covers("chromatic-notes", melody([62, 61, 60, 66, 64])),
      ).toEqual([ref(1, 61), ref(3, 66)]);
    });
  });

  describe("mostLegerLines", () => {
    it("counts the leger lines of the note furthest from its staff", () => {
      expect(
        DetectPitch.mostLegerLines([
          step(0, 0, [note("RightHand", 81), note("LeftHand", 36)]),
          step(1, 0.25, [note("RightHand", 84)]),
        ]),
      ).toEqual(2);
    });

    it("counts the line through B below middle C in treble clef", () => {
      expect(
        DetectPitch.mostLegerLines([step(0, 0, [note("RightHand", 59)])]),
      ).toEqual(1);
    });

    it("counts no lines for the B on the space just above the bass staff", () => {
      expect(
        DetectPitch.mostLegerLines([step(0, 0, [note("LeftHand", 59)])]),
      ).toEqual(0);
    });

    it("counts the lines of a note by its written letter, as for C flat above the treble staff", () => {
      expect(
        DetectPitch.mostLegerLines([
          step(0, 0, [spelled("C", -1, note("RightHand", 83))]),
        ]),
      ).toEqual(2);
    });

    it("counts no lines for an excerpt without notes", () => {
      expect(DetectPitch.mostLegerLines([])).toEqual(0);
    });
  });

  describe("legerLinesInUsualClef", () => {
    it("counts the lines above the treble staff for the right hand", () => {
      expect(DetectPitch.legerLinesInUsualClef("RightHand", 84)).toEqual(2);
    });

    it("counts the lines below the bass staff for the left hand", () => {
      expect(DetectPitch.legerLinesInUsualClef("LeftHand", 36)).toEqual(2);
    });

    it("counts middle C as none", () => {
      expect(DetectPitch.legerLinesInUsualClef("RightHand", 60)).toEqual(0);
    });
  });
});

/** A harmonic minor scale on A, up and down, with G sharp as its seventh note. */
const aHarmonicMinor = [57, 59, 60, 62, 64, 65, 68, 69, 64, 60, 59, 57];

/** A melodic minor scale on A, rising with F sharp and G sharp, then falling to the tonic. */
const aMelodicMinor = [57, 59, 60, 62, 64, 66, 68, 69, 64, 60, 59, 57];

const cMajorWithFSharp = [60, 62, 64, 66, 67, 65, 64, 62, 60, 64, 67, 72];

const dMajorWithCNatural = [62, 64, 66, 67, 69, 71, 72, 71, 69, 66, 64, 62];

function underClefs(upper: Clef, lower: Clef, given: Step): Step {
  return { ...given, clefs: { upper, lower } };
}

function shifted(octaves: number, given: Note): Note {
  return { ...given, octaveShift: octaves };
}

function spelled(letter: string, alter: number, given: Note): Note {
  return { ...given, spelling: { letter, alter } };
}

/** Quarter notes in the right hand, four to a measure. */
function melody(midis: readonly number[]): Step[] {
  return midis.map((midi, index) =>
    step(index, index / 4, [note("RightHand", midi)]),
  );
}

function inKey(fifths: number, given: Step): Step {
  return { ...given, keySignature: { fifths, mode: undefined } };
}

function ref(stepIndex: number, midi: number): NoteRef {
  return { stepIndex, midi };
}
