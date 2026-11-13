import { chord, note, step } from "#state/fixtures.ts";
import type { Note, Step } from "#state/score/step.ts";
import * as ChordThinning from "#state/sightReading/chordThinning.ts";

function midisOf(steps: readonly Step[]): number[][] {
  return steps.map((each) => each.notes.map((eachNote) => eachNote.midi));
}

function inVoice(voice: number, given: Note): Note {
  return { ...given, voice };
}

describe("SightReading.ChordThinning", () => {
  describe("steps", () => {
    it("keeps the outer notes of a chord of three or more", () => {
      expect(
        midisOf(
          ChordThinning.steps([
            step(0, 0, chord("RightHand", [64, 60, 72, 67])),
          ]),
        ),
      ).toEqual([[60, 72]]);
    });

    it("thins each hand's chord on its own", () => {
      expect(
        midisOf(
          ChordThinning.steps([
            step(0, 0, [
              ...chord("RightHand", [60, 64, 67]),
              ...chord("LeftHand", [48, 52, 55]),
            ]),
          ]),
        ),
      ).toEqual([[60, 67, 48, 55]]);
    });

    it("leaves a two-note chord whole", () => {
      expect(
        midisOf(
          ChordThinning.steps([step(0, 0, chord("RightHand", [60, 67]))]),
        ),
      ).toEqual([[60, 67]]);
    });

    it("thins each voice's chord on its own", () => {
      expect(
        midisOf(
          ChordThinning.steps([
            step(0, 0, [
              note("RightHand", 72),
              ...chord("RightHand", [60, 64, 67]).map((each) =>
                inVoice(2, each),
              ),
            ]),
          ]),
        ),
      ).toEqual([[72, 60, 67]]);
    });
  });

  describe("hasThickChords", () => {
    it("finds a chord of three notes in one hand", () => {
      expect(
        ChordThinning.hasThickChords([
          step(0, 0, chord("LeftHand", [48, 52, 55])),
        ]),
      ).toEqual(true);
    });

    it("does not count notes of both hands together", () => {
      expect(
        ChordThinning.hasThickChords([
          step(0, 0, [
            ...chord("RightHand", [60, 64]),
            ...chord("LeftHand", [48]),
          ]),
        ]),
      ).toEqual(false);
    });
  });
});
