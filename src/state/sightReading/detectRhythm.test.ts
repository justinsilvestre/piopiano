import {
  articulated,
  handRest,
  inTime,
  note,
  resting,
  step,
  tied,
  valued,
} from "#state/fixtures.ts";
import type { Note, Rest } from "#state/score/step.ts";
import type { NoteRef } from "#state/sightReading/pattern.ts";
import * as Pattern from "#state/sightReading/pattern.ts";

describe("SightReading.DetectRhythm, through Pattern.covers", () => {
  describe("time-signature patterns", () => {
    describe("cover the struck notes in their time", () => {
      for (const [id, beats, beatType] of [
        ["time-4-4", 4, 4],
        ["time-3-4", 3, 4],
        ["time-2-4", 2, 4],
        ["time-3-8", 3, 8],
      ] as const)
        it(id, () => {
          expect(
            Pattern.covers(id, [
              inTime(
                beats,
                beatType,
                step(0, 0, [note("RightHand", 60), note("LeftHand", 48)]),
              ),
            ]),
          ).toEqual([ref(0, 48), ref(0, 60)]);
        });
    });

    it("cover nothing in another time", () => {
      expect(
        Pattern.covers("time-3-4", [step(0, 0, [note("RightHand", 60)])]),
      ).toEqual([]);
    });
  });

  describe("note-value patterns", () => {
    describe("cover only the notes of their value and dots", () => {
      for (const [id, value, dots] of [
        ["whole-notes", "Whole", 0],
        ["half-notes", "Half", 0],
        ["dotted-half-notes", "Half", 1],
        ["quarter-notes", "Quarter", 0],
        ["eighth-notes", "Eighth", 0],
        ["sixteenth-notes", "Sixteenth", 0],
      ] as const)
        it(id, () => {
          expect(
            Pattern.covers(id, [
              step(0, 0, [
                valued(value, dots, "RightHand", 60),
                valued(value, 1 - dots, "RightHand", 64),
              ]),
            ]),
          ).toEqual([ref(0, 60)]);
        });
    });

    it("thirty-second-notes covers thirty-second notes, dotted or not", () => {
      expect(
        Pattern.covers("thirty-second-notes", [
          step(0, 0, [
            valued("ThirtySecond", 0, "RightHand", 60),
            valued("ThirtySecond", 1, "RightHand", 64),
            valued("Sixteenth", 0, "RightHand", 67),
          ]),
        ]),
      ).toEqual([ref(0, 60), ref(0, 64)]);
    });

    it("cover no note with a tremolo", () => {
      expect(
        Pattern.covers("half-notes", [
          step(0, 0, [withTremolo(valued("Half", 0, "RightHand", 60))]),
        ]),
      ).toEqual([]);
    });

    it("cover nothing without notes of their value", () => {
      expect(
        Pattern.covers("quarter-notes", [
          step(0, 0, [valued("Eighth", 0, "RightHand", 60)]),
        ]),
      ).toEqual([]);
    });
  });

  describe("dotted-pair patterns", () => {
    it("dotted-quarter-eighth covers a dotted quarter and the eighth after it in the same hand", () => {
      expect(
        Pattern.covers("dotted-quarter-eighth", [
          step(0, 0, [
            valued("Quarter", 1, "RightHand", 67),
            valued("Half", 0, "LeftHand", 48),
          ]),
          step(1, 0.375, [valued("Eighth", 0, "RightHand", 69)]),
        ]),
      ).toEqual([ref(0, 67), ref(1, 69)]);
    });

    it("dotted-quarter-eighth covers nothing when the eighth is in the other hand", () => {
      expect(
        Pattern.covers("dotted-quarter-eighth", [
          step(0, 0, [valued("Quarter", 1, "RightHand", 67)]),
          step(1, 0.375, [valued("Eighth", 0, "LeftHand", 48)]),
        ]),
      ).toEqual([]);
    });

    it("dotted-eighth-sixteenth covers a dotted eighth and the sixteenth after it", () => {
      expect(
        Pattern.covers("dotted-eighth-sixteenth", [
          step(0, 0, [valued("Eighth", 1, "RightHand", 67)]),
          step(1, 0.1875, [valued("Sixteenth", 0, "RightHand", 69)]),
        ]),
      ).toEqual([ref(0, 67), ref(1, 69)]);
    });

    it("dotted-eighth-sixteenth covers nothing when an eighth follows the dotted eighth", () => {
      expect(
        Pattern.covers("dotted-eighth-sixteenth", [
          step(0, 0, [valued("Eighth", 1, "RightHand", 67)]),
          step(1, 0.1875, [valued("Eighth", 0, "RightHand", 69)]),
        ]),
      ).toEqual([]);
    });
  });

  describe("ties", () => {
    it("covers the note that starts each tie", () => {
      expect(
        Pattern.covers("ties", [
          step(0, 0, [note("RightHand", 60), note("LeftHand", 48)]),
          step(1, 0.25, [tied("RightHand", 60), note("LeftHand", 50)]),
        ]),
      ).toEqual([ref(0, 60)]);
    });

    it("covers nothing when a pitch is struck again without a tie", () => {
      expect(
        Pattern.covers("ties", [
          step(0, 0, [note("RightHand", 60)]),
          step(1, 0.25, [note("RightHand", 60)]),
        ]),
      ).toEqual([]);
    });
  });

  describe("rest patterns", () => {
    describe("cover the first notes the resting hand strikes after the rest", () => {
      for (const [id, rest] of [
        ["whole-measure-rests", wholeMeasure(handRest("LeftHand", "Whole"))],
        ["half-rests", handRest("LeftHand", "Half")],
        ["quarter-rests", handRest("LeftHand", "Quarter")],
        ["eighth-rests", handRest("LeftHand", "Eighth")],
      ] as const)
        it(id, () => {
          expect(
            Pattern.covers(id, [
              resting(0, 0, [rest]),
              step(1, 0.5, [note("RightHand", 60), note("LeftHand", 48)]),
              step(2, 0.75, [note("LeftHand", 50)]),
            ]),
          ).toEqual([ref(1, 48)]);
        });
    });

    it("cover nothing when the hand does not play again", () => {
      expect(
        Pattern.covers("half-rests", [
          step(0, 0, [note("RightHand", 60)]),
          resting(1, 0.5, [handRest("RightHand", "Half")]),
        ]),
      ).toEqual([]);
    });

    it("half-rests cover nothing for a whole-measure rest", () => {
      expect(
        Pattern.covers("half-rests", [
          inTime(
            2,
            4,
            resting(0, 0, [wholeMeasure(handRest("LeftHand", "Half"))]),
          ),
          step(1, 1, [note("LeftHand", 48)]),
        ]),
      ).toEqual([]);
    });

    it("whole-measure-rests cover nothing for a rest that fills a pickup measure", () => {
      expect(
        Pattern.covers("whole-measure-rests", [
          resting(0, 0, [wholeMeasure(handRest("LeftHand", "Quarter"))]),
          step(1, 0.25, [note("LeftHand", 48)]),
        ]),
      ).toEqual([]);
    });

    it("quarter-rests cover a quarter rest that fills a pickup measure", () => {
      expect(
        Pattern.covers("quarter-rests", [
          resting(0, 0, [wholeMeasure(handRest("LeftHand", "Quarter"))]),
          step(1, 0.25, [note("LeftHand", 48)]),
        ]),
      ).toEqual([ref(1, 48)]);
    });

    it("cover the first notes, in the order of the steps, at a step after the rest by index", () => {
      expect(
        Pattern.covers("quarter-rests", [
          resting(5, 0, [handRest("RightHand", "Quarter")]),
          step(2, 0.25, [note("RightHand", 60)]),
          step(9, 0.5, [note("RightHand", 62)]),
          step(7, 0.75, [note("RightHand", 64)]),
        ]),
      ).toEqual([ref(9, 62)]);
    });

    it("cover the notes after each of several rests", () => {
      expect(
        Pattern.covers("quarter-rests", [
          resting(0, 0, [handRest("RightHand", "Quarter")]),
          step(1, 0.25, [note("RightHand", 60)]),
          resting(2, 0.5, [handRest("RightHand", "Quarter")]),
          step(3, 0.75, [note("RightHand", 62)]),
        ]),
      ).toEqual([ref(1, 60), ref(3, 62)]);
    });
  });

  describe("articulation patterns", () => {
    it("staccato covers the notes marked staccato", () => {
      expect(
        Pattern.covers("staccato", [
          step(0, 0, [
            articulated(["Staccato"], "RightHand", 60),
            note("RightHand", 64),
          ]),
        ]),
      ).toEqual([ref(0, 60)]);
    });

    it("accents covers the notes marked with an accent", () => {
      expect(
        Pattern.covers("accents", [
          step(0, 0, [articulated(["Staccato", "Accent"], "RightHand", 60)]),
        ]),
      ).toEqual([ref(0, 60)]);
    });

    it("accents covers nothing without accents", () => {
      expect(
        Pattern.covers("accents", [
          step(0, 0, [articulated(["Staccato"], "RightHand", 60)]),
        ]),
      ).toEqual([]);
    });
  });

  describe("ornaments", () => {
    it("covers a note with a tremolo, since a tremolo is written as an ornament", () => {
      expect(
        Pattern.covers("ornaments", [
          step(0, 0, [
            withTremolo(valued("Half", 0, "RightHand", 60)),
            valued("Half", 0, "RightHand", 64),
          ]),
        ]),
      ).toEqual([ref(0, 60)]);
    });
  });
});

function withTremolo(given: Note): Note {
  return { ...given, tremolo: "Repeated" };
}

function wholeMeasure(rest: Rest): Rest {
  return { ...rest, wholeMeasure: true };
}

function ref(stepIndex: number, midi: number): NoteRef {
  return { stepIndex, midi };
}
