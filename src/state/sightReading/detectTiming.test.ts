import {
  chord,
  lasting,
  note,
  shifted,
  spread,
  step,
  tied,
  withTempo,
} from "#state/fixtures.ts";
import type { Step } from "#state/score/step.ts";
import type { NoteRef } from "#state/sightReading/pattern.ts";
import * as Pattern from "#state/sightReading/pattern.ts";

describe("The detectors for the remaining patterns, through Pattern.covers", () => {
  describe("syncopation", () => {
    it("covers a quarter note that starts off the beat", () => {
      expect(
        Pattern.covers("syncopation", [
          step(0, 0.125, [note("RightHand", 60)]),
        ]),
      ).toEqual([ref(0, 60)]);
    });

    it("covers nothing for eighth notes that end on the beat", () => {
      expect(
        Pattern.covers("syncopation", [
          step(0, 0.125, [lasting(0.125, "RightHand", 60)]),
        ]),
      ).toEqual([]);
    });

    it("covers nothing for a quarter note on the beat", () => {
      expect(
        Pattern.covers("syncopation", [step(0, 0.25, [note("RightHand", 60)])]),
      ).toEqual([]);
    });

    it("covers nothing for a note tied from an earlier one", () => {
      expect(
        Pattern.covers("syncopation", [
          step(0, 0.125, [tied("RightHand", 60)]),
        ]),
      ).toEqual([]);
    });
  });

  describe("tempo-changes", () => {
    it("covers the notes struck where the tempo changes", () => {
      expect(
        Pattern.covers("tempo-changes", [
          step(0, 0, [note("RightHand", 60)]),
          withTempo(80, step(1, 0.25, [note("RightHand", 62)])),
        ]),
      ).toEqual([ref(1, 62)]);
    });

    it("moves to the next step that strikes a note when the changing step strikes none", () => {
      expect(
        Pattern.covers("tempo-changes", [
          step(0, 0, [note("RightHand", 60)]),
          withTempo(80, step(1, 0.25, [])),
          withTempo(80, step(2, 0.5, [note("RightHand", 64)])),
        ]),
      ).toEqual([ref(2, 64)]);
    });

    it("covers the notes struck where the tempo changes in an excerpt that begins later in the piece", () => {
      expect(
        Pattern.covers("tempo-changes", [
          step(40, 10, [note("RightHand", 60)]),
          withTempo(80, step(41, 10.25, [note("RightHand", 62)])),
        ]),
      ).toEqual([ref(41, 62)]);
    });

    it("covers the notes struck where words mark a tempo change", () => {
      expect(
        Pattern.covers("tempo-changes", [
          step(0, 0, [note("RightHand", 60)]),
          markingTempoChange(step(1, 0.25, [note("RightHand", 62)])),
        ]),
      ).toEqual([ref(1, 62)]);
    });

    it("covers nothing for words that mark a tempo change at the first step", () => {
      expect(
        Pattern.covers("tempo-changes", [
          markingTempoChange(step(0, 0, [note("RightHand", 60)])),
          step(1, 0.25, [note("RightHand", 62)]),
        ]),
      ).toEqual([]);
    });

    it("covers nothing when the tempo stays the same", () => {
      expect(
        Pattern.covers("tempo-changes", [
          step(0, 0, [note("RightHand", 60)]),
          step(1, 0.25, [note("RightHand", 62)]),
        ]),
      ).toEqual([]);
    });
  });

  describe("octave-sign", () => {
    it("covers the notes under a sign", () => {
      expect(
        Pattern.covers("octave-sign", [
          step(0, 0, [shifted(1, "RightHand", 84), note("LeftHand", 48)]),
        ]),
      ).toEqual([ref(0, 84)]);
    });

    it("covers nothing without a sign", () => {
      expect(
        Pattern.covers("octave-sign", [step(0, 0, [note("RightHand", 84)])]),
      ).toEqual([]);
    });
  });

  describe("four-part-chords", () => {
    it("covers a step where each hand strikes two notes", () => {
      expect(
        Pattern.covers("four-part-chords", [
          step(0, 0, [
            ...chord("RightHand", [64, 67]),
            ...chord("LeftHand", [48, 55]),
          ]),
        ]),
      ).toEqual([ref(0, 48), ref(0, 55), ref(0, 64), ref(0, 67)]);
    });

    it("covers nothing when one hand strikes three and the other one", () => {
      expect(
        Pattern.covers("four-part-chords", [
          step(0, 0, [
            ...chord("RightHand", [60, 64, 67]),
            ...chord("LeftHand", [48]),
          ]),
        ]),
      ).toEqual([]);
    });
  });

  describe("spread-chords", () => {
    it("covers the notes of a spread chord", () => {
      expect(
        Pattern.covers("spread-chords", [
          step(0, 0, spread("RightHand", [60, 64, 67])),
          step(1, 0.25, chord("RightHand", [60, 64])),
        ]),
      ).toEqual([ref(0, 60), ref(0, 64), ref(0, 67)]);
    });
  });
});

function markingTempoChange(given: Step): Step {
  return { ...given, marksTempoChange: true };
}

function ref(stepIndex: number, midi: number): NoteRef {
  return { stepIndex, midi };
}
