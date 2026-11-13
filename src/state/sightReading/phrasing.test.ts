import { lasting, note, step } from "#state/fixtures.ts";
import * as Key from "#state/score/key.ts";
import type { Tonality } from "#state/sightReading/phrasing.ts";
import * as Phrasing from "#state/sightReading/phrasing.ts";

describe("SightReading.Phrasing", () => {
  describe("restShare", () => {
    it("gives the share of the measures in which the hand sounds nothing", () => {
      expect(
        Phrasing.restShare("RightHand", [
          step(0, 0, [lasting(0.5, "RightHand", 60)]),
        ]),
      ).toBeCloseTo(0.5, 6);
    });

    it("counts overlapping notes once", () => {
      expect(
        Phrasing.restShare("RightHand", [
          step(0, 0, [lasting(0.5, "RightHand", 60), note("RightHand", 64)]),
          step(1, 0.25, [lasting(0.75, "RightHand", 67)]),
        ]),
      ).toBeCloseTo(0, 6);
    });
  });

  describe("silentDownbeats", () => {
    it("counts the measures whose downbeat the hand rests on", () => {
      expect(
        Phrasing.silentDownbeats(false, "RightHand", [
          step(0, 0, [note("LeftHand", 48)]),
          step(1, 0.25, [note("RightHand", 60)]),
          step(4, 1, [note("RightHand", 62)]),
          step(8, 2, [note("LeftHand", 48)]),
        ]),
      ).toEqual(2);
    });

    it("takes a note held over the barline as sounding on the downbeat", () => {
      expect(
        Phrasing.silentDownbeats(false, "RightHand", [
          step(0, 0.5, [lasting(0.75, "RightHand", 60)]),
          step(4, 1, [note("LeftHand", 48)]),
        ]),
      ).toEqual(1);
    });

    it("leaves out a pickup measure", () => {
      expect(
        Phrasing.silentDownbeats(true, "RightHand", [
          step(0, 0.75, [note("LeftHand", 48)]),
          step(4, 1, [note("RightHand", 60)]),
        ]),
      ).toEqual(0);
    });
  });

  describe("endsOnChromatic", () => {
    it("tells that the last note is outside the key", () => {
      expect(
        Phrasing.endsOnChromatic(cMajor, "RightHand", [
          step(0, 0, [note("RightHand", 60)]),
          step(1, 0.25, [note("RightHand", 66)]),
        ]),
      ).toEqual(true);
    });

    it("takes the raised seventh as part of a minor key", () => {
      expect(
        Phrasing.endsOnChromatic(aMinor, "RightHand", [
          step(0, 0, [note("RightHand", 68)]),
        ]),
      ).toEqual(false);
    });

    it("takes the raised seventh of the relative minor as part of the key when the mode is open", () => {
      expect(
        Phrasing.endsOnChromatic(
          Phrasing.tonalityOf(undefined, 0),
          "RightHand",
          [step(0, 0, [note("RightHand", 68)])],
        ),
      ).toEqual(false);
    });

    it("takes a raised fourth as outside the key when the mode is open", () => {
      expect(
        Phrasing.endsOnChromatic(
          Phrasing.tonalityOf(undefined, 0),
          "RightHand",
          [step(0, 0, [note("RightHand", 66)])],
        ),
      ).toEqual(true);
    });

    it("takes a note of the key as no chromatic ending", () => {
      expect(
        Phrasing.endsOnChromatic(cMajor, "RightHand", [
          step(0, 0, [note("RightHand", 67)]),
        ]),
      ).toEqual(false);
    });
  });

  describe("endsOnLeadingNote", () => {
    it("tells that the lowest last note is the leading note", () => {
      expect(
        Phrasing.endsOnLeadingNote(cMajor, "LeftHand", [
          step(0, 0, [note("LeftHand", 47), note("LeftHand", 55)]),
        ]),
      ).toEqual(true);
    });

    it("tells that the lowest last note is not the leading note", () => {
      expect(
        Phrasing.endsOnLeadingNote(cMajor, "LeftHand", [
          step(0, 0, [note("LeftHand", 43), note("LeftHand", 59)]),
        ]),
      ).toEqual(false);
    });
  });
});

const cMajor: Tonality = Phrasing.tonalityOf(Key.fromSignature("Major", 0), 0);

const aMinor: Tonality = Phrasing.tonalityOf(Key.fromSignature("Minor", 0), 0);
