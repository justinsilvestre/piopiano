import { graced, note, step } from "#state/fixtures.ts";
import type { Ornament } from "#state/score/notation.ts";
import type { Note, Tremolo } from "#state/score/step.ts";
import * as OrnamentRemoval from "#state/sightReading/ornamentRemoval.ts";

function ornamented(ornament: Ornament): Note {
  return { ...note("RightHand", 60), ornament };
}

function withTremolo(tremolo: Tremolo): Note {
  return { ...note("RightHand", 60), tremolo };
}

describe("SightReading.OrnamentRemoval", () => {
  describe("steps", () => {
    it("takes away a trill and keeps its main note", () => {
      expect(
        OrnamentRemoval.steps([step(0, 0, [ornamented("Trill")])])
          .flatMap((each) => each.notes)
          .map((each) => [each.midi, each.ornament]),
      ).toEqual([[60, undefined]]);
    });

    it("takes away a tremolo on one note", () => {
      expect(
        OrnamentRemoval.steps([step(0, 0, [withTremolo("Repeated")])])
          .flatMap((each) => each.notes)
          .map((each) => each.tremolo),
      ).toEqual([undefined]);
    });

    it("takes away the keys of grace notes", () => {
      expect(
        OrnamentRemoval.steps([
          step(0, 0, [graced([62], note("RightHand", 60))]),
        ])
          .flatMap((each) => each.notes)
          .map((each) => each.graceMidis),
      ).toEqual([[]]);
    });
  });

  describe("canRemove", () => {
    it("finds grace notes", () => {
      expect(
        OrnamentRemoval.canRemove([step(0, 0, [ornamented("GraceNotes")])]),
      ).toEqual(true);
    });

    it("finds nothing to remove in plain notes", () => {
      expect(
        OrnamentRemoval.canRemove([step(0, 0, [note("RightHand", 60)])]),
      ).toEqual(false);
    });

    it("refuses music with a tremolo between two notes, which has no plain reading", () => {
      expect(
        OrnamentRemoval.canRemove([
          step(0, 0, [ornamented("LowerMordent"), withTremolo("Alternating")]),
        ]),
      ).toEqual(false);
    });
  });
});
