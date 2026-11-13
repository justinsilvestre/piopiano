import { range } from "#core/basics.ts";
import { chord, step, tied } from "#state/fixtures.ts";
import type { Key, Letter } from "#state/score/key.ts";
import * as KeyFinding from "#state/score/keyFinding.ts";
import type { KeySignature, Mode } from "#state/score/keySignature.ts";
import type { Step } from "#state/score/step.ts";

describe("KeyFinding", () => {
  describe("ofSteps", () => {
    it("finds C major in a C major scale and cadence", () => {
      expect(KeyFinding.ofSteps(inSignature(0, cMajor))).toEqual(
        key("C", 0, "Major"),
      );
    });

    it("finds A minor in harmonic minor material without a signature", () => {
      expect(KeyFinding.ofSteps(inSignature(0, aMinor))).toEqual(
        key("A", 0, "Minor"),
      );
    });

    it("finds G minor written with one flat, rather than a key of the signature", () => {
      expect(
        KeyFinding.ofSteps(inSignature(-1, transpose(-2, aMinor))),
      ).toEqual(key("G", 0, "Minor"));
    });

    it("spells a key with six sharps to match its signature", () => {
      expect(KeyFinding.ofSteps(inSignature(6, transpose(6, cMajor)))).toEqual(
        key("F", 1, "Major"),
      );
    });

    it("spells a key with six flats when the signature does not match and has no sharps", () => {
      expect(KeyFinding.ofSteps(inSignature(0, transpose(6, cMajor)))).toEqual(
        key("G", -1, "Major"),
      );
    });

    it("spells a key with six sharps when the signature does not match and has sharps", () => {
      expect(KeyFinding.ofSteps(inSignature(1, transpose(6, cMajor)))).toEqual(
        key("F", 1, "Major"),
      );
    });

    it("spells a key with fewer flats than sharps when the signature does not match", () => {
      expect(KeyFinding.ofSteps(inSignature(0, transpose(1, cMajor)))).toEqual(
        key("D", -1, "Major"),
      );
    });

    it("ignores tied continuations of notes", () => {
      expect(
        KeyFinding.ofSteps(
          withTiedContinuations([61, 66, 68], inSignature(0, cMajor)),
        ),
      ).toEqual(key("C", 0, "Major"));
    });

    it("finds nothing in an empty range", () => {
      expect(KeyFinding.ofSteps([])).toEqual(undefined);
    });

    it("finds nothing in a range only a few beats long", () => {
      expect(
        KeyFinding.ofSteps(
          inSignature(0, [
            [48, 52, 55],
            [55, 59, 62],
            [48, 52, 55],
          ]),
        ),
      ).toEqual(undefined);
    });

    it("finds nothing in a chromatic scale", () => {
      expect(
        KeyFinding.ofSteps(
          inSignature(
            0,
            range(60, 71).map((midi) => [midi]),
          ),
        ),
      ).toEqual(undefined);
    });
  });

  describe("ofPiece", () => {
    it("finds the key of a piece that states no mode", () => {
      expect(KeyFinding.ofPiece(inSignature(0, cMajor))).toEqual(
        key("C", 0, "Major"),
      );
    });

    it("takes a stated major or minor mode as written", () => {
      expect(
        KeyFinding.ofPiece(
          inStatedSignature({ fifths: -1, mode: "Minor" }, cMajor),
        ),
      ).toEqual(key("D", 0, "Minor"));
    });

    it("works out the tonic of a stated church mode", () => {
      expect(
        KeyFinding.ofPiece(
          inStatedSignature({ fifths: 0, mode: "Dorian" }, cMajor),
        ),
      ).toEqual(key("D", 0, "Dorian"));
    });

    it("keeps the key a piece begins and ends in over a long passage in another key", () => {
      expect(
        KeyFinding.ofPiece(
          renumbered([
            ...inSignature(0, cMajor),
            ...inSignature(
              1,
              Array.from({ length: 4 }, () => transpose(7, cMajor)).flat(),
            ),
            ...inSignature(0, cMajor),
          ]),
        ),
      ).toEqual(key("C", 0, "Major"));
    });

    it("finds nothing in an empty piece", () => {
      expect(KeyFinding.ofPiece([])).toEqual(undefined);
    });
  });
});

/** A C major scale followed by the chords I, IV, V, and I, one quarter note per step. */
const cMajor: readonly (readonly number[])[] = [
  ...[60, 62, 64, 65, 67, 69, 71, 72].map((midi) => [midi]),
  [48, 52, 55],
  [53, 57, 60],
  [55, 59, 62],
  [48, 52, 55],
];

/** An A harmonic minor scale followed by the chords i, iv, V, and i, one quarter note per step. */
const aMinor: readonly (readonly number[])[] = [
  ...[57, 59, 60, 62, 64, 65, 68, 69].map((midi) => [midi]),
  [45, 48, 52],
  [50, 53, 57],
  [52, 56, 59],
  [45, 48, 52],
];

function transpose(
  semitones: number,
  chords: readonly (readonly number[])[],
): number[][] {
  return chords.map((midis) => midis.map((midi) => midi + semitones));
}

function inSignature(
  fifths: number,
  chords: readonly (readonly number[])[],
): Step[] {
  return inStatedSignature({ fifths, mode: undefined }, chords);
}

/** Steps of quarter-note chords, one after another, under the given key signature. */
function inStatedSignature(
  signature: KeySignature,
  chords: readonly (readonly number[])[],
): Step[] {
  return chords.map((midis, index) => ({
    ...step(index, index * 0.25, chord("RightHand", midis)),
    keySignature: signature,
  }));
}

/** Gives steps joined from separate lists consecutive indexes and timestamps. */
function renumbered(steps: readonly Step[]): Step[] {
  return steps.map((original, index) => ({
    ...step(index, index * 0.25, original.notes),
    keySignature: original.keySignature,
  }));
}

function withTiedContinuations(
  midis: readonly number[],
  steps: readonly Step[],
): Step[] {
  return steps.map((original) => ({
    ...original,
    notes: [...original.notes, ...midis.map((midi) => tied("RightHand", midi))],
  }));
}

function key(letter: Letter, alteration: number, mode: Mode): Key {
  return { tonic: { letter, alteration }, mode };
}
