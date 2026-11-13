import { chord, note, step } from "#state/fixtures.ts";
import { asPickup, bar, chords, stepsOf } from "#state/measureFixtures.ts";
import type { Step } from "#state/score/step.ts";
import type { NoteRef } from "#state/sightReading/pattern.ts";
import * as Pattern from "#state/sightReading/pattern.ts";

describe("SightReading.DetectTexture, through Pattern.covers", () => {
  describe("hands patterns", () => {
    it("hands-together covers the notes of the measures where both hands play", () => {
      expect(
        Pattern.covers(
          "hands-together",
          stepsOf([
            bar([[0, [60]]]),
            chords([
              [[0, 2], [64], []],
              [[2, 2], [], [48]],
            ]),
          ]),
        ),
      ).toEqual([ref(1, 64), ref(2, 48)]);
    });

    it("hands-together covers nothing when the hands take turns", () => {
      expect(
        Pattern.covers(
          "hands-together",
          stepsOf([bar([[0, [60]]]), chords([[[0, 4], [], [48]]])]),
        ),
      ).toEqual([]);
    });
  });

  describe("two-note-chords", () => {
    it("covers the notes where one hand strikes exactly two", () => {
      expect(
        Pattern.covers("two-note-chords", [
          step(0, 0, [...chord("RightHand", [60, 64]), note("LeftHand", 48)]),
          step(1, 0.25, chord("RightHand", [60, 64, 67])),
        ]),
      ).toEqual([ref(0, 60), ref(0, 64)]);
    });

    it("covers nothing when each hand strikes one note at a time", () => {
      expect(
        Pattern.covers("two-note-chords", [
          step(0, 0, [note("RightHand", 60), note("LeftHand", 48)]),
        ]),
      ).toEqual([]);
    });
  });

  describe("pickup", () => {
    it("covers the notes of a first measure shorter than its time signature", () => {
      expect(
        Pattern.covers(
          "pickup",
          stepsOf([asPickup(1, bar([[0, [67]]])), bar([[0, [72]]])]),
        ),
      ).toEqual([ref(0, 67)]);
    });

    it("covers nothing when the first measure is full", () => {
      expect(
        Pattern.covers("pickup", stepsOf([bar([[0, [67]]]), bar([[0, [72]]])])),
      ).toEqual([]);
    });
  });

  describe("clef-changes", () => {
    it("covers the notes struck on a staff where its clef changes", () => {
      expect(
        Pattern.covers("clef-changes", [
          step(0, 0, [note("LeftHand", 48)]),
          inTrebleBelow(step(1, 0.25, [note("LeftHand", 60)])),
        ]),
      ).toEqual([ref(1, 60)]);
    });

    it("covers the next notes struck on the staff when its hand rests where the clef changes", () => {
      expect(
        Pattern.covers("clef-changes", [
          step(0, 0, [note("LeftHand", 48)]),
          inTrebleBelow(step(1, 0.25, [note("RightHand", 72)])),
          inTrebleBelow(step(2, 0.5, [note("LeftHand", 60)])),
        ]),
      ).toEqual([ref(2, 60)]);
    });

    it("covers nothing when the clefs stay the same", () => {
      expect(
        Pattern.covers("clef-changes", [
          step(0, 0, [note("LeftHand", 48)]),
          step(1, 0.25, [note("LeftHand", 50)]),
        ]),
      ).toEqual([]);
    });
  });
});

function inTrebleBelow(given: Step): Step {
  return { ...given, clefs: { upper: "Treble", lower: "Treble" } };
}

function ref(stepIndex: number, midi: number): NoteRef {
  return { stepIndex, midi };
}
