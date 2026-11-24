import { describe, expect, it } from "vitest";
import type { ChordHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { inKeyOrder } from "#state/harmonicAnalysis/engine/layers/chords/keyQualityTies.ts";
import type { Quality } from "#state/harmonicAnalysis/patterns/chord.ts";
import { chord, key } from "#state/harmonicAnalysis/patterns/chordForTest.ts";

const A = 9;
const B = 11;
const C = 0;
const D = 2;
const E = 4;
const G = 7;

/** A chord hypothesis with only what the tie-break reads. */
const hypothesis = (root: string, quality: Quality, start = 0) =>
  ({
    id: `${root}${quality}${start}`,
    start,
    end: undefined,
    chord: chord(root, quality),
  }) as ChordHypothesis;

const ids = (chords: readonly ChordHypothesis[]) =>
  chords.map((each) => each.id);

const am7 = hypothesis("A", "MinorSeventh");
const aø7 = hypothesis("A", "HalfDiminishedSeventh");
const g = hypothesis("G", "Major");
const inCMinor = () => key("C", "Minor");

describe("inKeyOrder", () => {
  describe("in C minor, over A, C and G", () => {
    it("lists the minor seventh right after the half-diminished seventh", () => {
      expect(
        ids(inKeyOrder([am7, g, aø7], () => new Set([A, C, G]), inCMinor)),
      ).toEqual(ids([g, aø7, am7]));
    });
  });

  describe("in A minor, over B and D", () => {
    const bm = hypothesis("B", "Minor");
    const bDiminished = hypothesis("B", "Diminished");

    it("lists the minor triad right after the diminished triad", () => {
      expect(
        ids(
          inKeyOrder(
            [bm, bDiminished],
            () => new Set([B, D]),
            () => key("A", "Minor"),
          ),
        ),
      ).toEqual(ids([bDiminished, bm]));
    });
  });

  describe("in A minor, over E and B", () => {
    const e = hypothesis("E", "Major");
    const em = hypothesis("E", "Minor");

    it("keeps the order, since the readings differ in their third", () => {
      expect(
        ids(
          inKeyOrder(
            [em, e],
            () => new Set([E, B]),
            () => key("A", "Minor"),
          ),
        ),
      ).toEqual(ids([em, e]));
    });
  });

  describe("in C minor, where the E sounds", () => {
    it("keeps the order", () => {
      expect(
        ids(inKeyOrder([am7, g, aø7], () => new Set([A, C, E, G]), inCMinor)),
      ).toEqual(ids([am7, g, aø7]));
    });
  });

  describe("with chords that begin at different events", () => {
    const later = hypothesis("A", "HalfDiminishedSeventh", 1);

    it("keeps the order", () => {
      expect(
        ids(inKeyOrder([am7, later], () => new Set([A, C, G]), inCMinor)),
      ).toEqual(ids([am7, later]));
    });
  });

  describe("with no key heard", () => {
    it("keeps the order", () => {
      expect(
        ids(
          inKeyOrder(
            [am7, aø7],
            () => new Set([A, C, G]),
            () => undefined,
          ),
        ),
      ).toEqual(ids([am7, aø7]));
    });
  });
});
