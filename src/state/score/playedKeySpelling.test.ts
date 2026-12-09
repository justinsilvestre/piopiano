import { describe, expect, it } from "vitest";
import { note } from "#state/fixtures.ts";
import { spellPlayedKey } from "#state/score/playedKeySpelling.ts";
import type { Note } from "#state/score/step.ts";

function spelledAs(letter: string, alter: number, given: Note): Note {
  return { ...given, spelling: { letter, alter } };
}

describe("spellPlayedKey", () => {
  describe("for a key in the key signature's scale", () => {
    it("takes the signature's letter", () => {
      expect(spellPlayedKey(66, 1, []).pitch).toEqual({
        spelling: { letter: "F", alteration: 1 },
        octave: 4,
      });
    });

    it("needs no accidental", () => {
      expect(spellPlayedKey(66, 1, []).accidental).toBeUndefined();
    });

    it("takes a flat from a flat signature", () => {
      expect(spellPlayedKey(70, -1, []).pitch.spelling).toEqual({
        letter: "B",
        alteration: -1,
      });
    });
  });

  describe("for a key outside the key signature's scale", () => {
    it("spells it with a sharp when that lies nearer the signature's notes", () => {
      expect(spellPlayedKey(61, 0, []).pitch.spelling).toEqual({
        letter: "C",
        alteration: 1,
      });
    });

    it("spells it with a flat when that lies nearer the signature's notes", () => {
      expect(spellPlayedKey(63, 0, []).pitch.spelling).toEqual({
        letter: "E",
        alteration: -1,
      });
    });

    it("spells it with a sharp without a flat signature when both lie as near", () => {
      expect(spellPlayedKey(68, 0, []).pitch.spelling).toEqual({
        letter: "G",
        alteration: 1,
      });
    });

    it("spells it with a flat under a flat signature when both lie as near", () => {
      expect(spellPlayedKey(61, -1, []).pitch.spelling).toEqual({
        letter: "D",
        alteration: -1,
      });
    });

    it("writes the accidental", () => {
      expect(spellPlayedKey(61, 0, []).accidental).toBe(1);
    });

    it("writes a natural for a letter the signature alters", () => {
      expect(spellPlayedKey(65, 1, []).accidental).toBe(0);
    });
  });

  describe("after notes written earlier in the measure", () => {
    it("spells the key as a note of the same pitch class was spelled", () => {
      expect(
        spellPlayedKey(75, 0, [spelledAs("D", 1, note("RightHand", 63))]).pitch
          .spelling,
      ).toEqual({ letter: "D", alteration: 1 });
    });

    it("needs no accidental when an earlier note at the same place has it", () => {
      expect(
        spellPlayedKey(61, 0, [note("RightHand", 61)]).accidental,
      ).toBeUndefined();
    });

    it("needs an accidental when the earlier note was in another octave", () => {
      expect(spellPlayedKey(73, 0, [note("RightHand", 61)]).accidental).toBe(1);
    });

    it("writes a natural to cancel an earlier accidental at the same place", () => {
      expect(spellPlayedKey(60, 0, [note("RightHand", 61)]).accidental).toBe(0);
    });
  });
});
