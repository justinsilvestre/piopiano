import { describe, expect, it } from "vitest";
import type { ChordHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { sameRootTiesBehind } from "#state/harmonicAnalysis/engine/layers/chords/sameRootTies.ts";
import type { Quality } from "#state/harmonicAnalysis/patterns/chord.ts";
import { chord } from "#state/harmonicAnalysis/patterns/chordForTest.ts";

/** A chord hypothesis with only what the ties read. */
const hypothesis = (
  root: string,
  quality: Quality,
  start = 0,
  end: number | undefined = undefined,
) =>
  ({
    id: `${root}${quality}${start}-${end}`,
    start,
    end,
    chord: chord(root, quality),
  }) as ChordHypothesis;

const bm7 = hypothesis("B", "MinorSeventh");
const bø7 = hypothesis("B", "HalfDiminishedSeventh");

const tiedWith =
  (...ids: readonly string[]) =>
  (id: string) =>
    ids.includes(id);

describe("sameRootTiesBehind", () => {
  describe("where two readings of one root over one span tie and neither is on the best path", () => {
    it("puts the one listed second behind the one listed first", () => {
      expect([
        ...sameRootTiesBehind(
          [bm7, bø7],
          () => false,
          tiedWith(bm7.id, bø7.id),
        ),
      ]).toEqual([bø7.id]);
    });
  });

  describe("where the reading listed second is on the best path", () => {
    it("puts the one listed first behind it", () => {
      expect([
        ...sameRootTiesBehind(
          [bm7, bø7],
          (id) => id === bø7.id,
          tiedWith(bm7.id, bø7.id),
        ),
      ]).toEqual([bm7.id]);
    });
  });

  describe("where the reading listed first falls behind the best path", () => {
    it("puts nothing behind", () => {
      expect(
        sameRootTiesBehind([bm7, bø7], () => false, tiedWith(bø7.id)).size,
      ).toBe(0);
    });
  });

  describe("where the two readings end at different events", () => {
    it("puts nothing behind", () => {
      const longer = hypothesis("B", "HalfDiminishedSeventh", 0, 6);
      expect(
        sameRootTiesBehind(
          [hypothesis("B", "MinorSeventh", 0, 5), longer],
          () => false,
          () => true,
        ).size,
      ).toBe(0);
    });
  });

  describe("where the two readings have different roots", () => {
    it("puts nothing behind", () => {
      expect(
        sameRootTiesBehind(
          [hypothesis("D", "HalfDiminishedSeventh"), hypothesis("F", "Major")],
          () => false,
          () => true,
        ).size,
      ).toBe(0);
    });
  });

  describe("where a seventh chord and a triad on one root tie", () => {
    it("puts the one listed second behind", () => {
      const gmaj7 = hypothesis("G", "MajorSeventh");
      expect([
        ...sameRootTiesBehind(
          [hypothesis("G", "Major"), gmaj7],
          () => false,
          () => true,
        ),
      ]).toEqual([gmaj7.id]);
    });
  });
});
