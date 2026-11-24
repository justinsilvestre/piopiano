import { describe, expect, it } from "vitest";
import { shortfallsWithParallelModes } from "#state/harmonicAnalysis/engine/layers/keys/keyParallelModes.ts";
import { KEY_COUNT } from "#state/harmonicAnalysis/engine/layers/keys/keyProfiles.ts";
import {
  type KeySearch,
  newKeySearch,
  preferredKeyAt,
  searchKeys,
  shortfallAt,
} from "#state/harmonicAnalysis/engine/layers/keys/keySearch.ts";

const C_MAJOR = 0;
const E_FLAT_MAJOR = 3;
const C_MINOR = 12;
const MARGIN = 8;
const FAR_BEHIND = 30;

/**
 * Lowers the shortfalls of the segments from `from` on, given the preferred key of every segment heard, one segment every `secondsApart` seconds.
 * Every key falls `FAR_BEHIND` behind at every segment, except the preferred key, which falls nothing behind.
 */
function lowered(
  preferred: readonly number[],
  {
    from = 0,
    secondsApart = 1,
    behind = FAR_BEHIND,
  }: Readonly<{ from?: number; secondsApart?: number; behind?: number }> = {},
): (segment: number, key: number) => number {
  const shortfalls = new Float32Array(
    (preferred.length - from) * KEY_COUNT,
  ).fill(behind);
  for (let segment = from; segment < preferred.length; segment++)
    shortfalls[(segment - from) * KEY_COUNT + (preferred[segment] ?? 0)] = 0;
  const result = shortfallsWithParallelModes(
    shortfalls,
    {
      from,
      count: preferred.length,
      preferredAt: (segment) => preferred[segment] ?? 0,
      secondsAt: (segment) => segment * secondsApart,
    },
    MARGIN,
  );
  return (segment, key) => result[(segment - from) * KEY_COUNT + key] ?? 0;
}

const MAJOR_THEN_MINOR = [C_MAJOR, C_MAJOR, C_MINOR, C_MINOR, C_MINOR];
const MINOR_THEN_MAJOR = [C_MINOR, C_MINOR, C_MINOR, C_MAJOR, C_MAJOR];

describe("shortfallsWithParallelModes", () => {
  describe("when the best labelling takes the major key shortly before a stretch in its parallel minor", () => {
    it("brings the major key within the margin over the stretch", () => {
      expect(lowered(MAJOR_THEN_MINOR)(4, C_MAJOR)).toBe(MARGIN);
    });

    it("leaves a key that is not the parallel key as it was", () => {
      expect(lowered(MAJOR_THEN_MINOR)(4, E_FLAT_MAJOR)).toBe(FAR_BEHIND);
    });

    it("lowers it where the major key was taken before the first segment weighed", () => {
      expect(lowered(MAJOR_THEN_MINOR, { from: 3 })(4, C_MAJOR)).toBe(MARGIN);
    });
  });

  describe("when the best labelling takes the major key shortly after a stretch in its parallel minor", () => {
    it("brings the major key within the margin over the stretch", () => {
      expect(lowered(MINOR_THEN_MAJOR)(0, C_MAJOR)).toBe(MARGIN);
    });
  });

  describe("when the best labelling takes the minor key shortly before a stretch in its parallel major", () => {
    it("brings the minor key within the margin over the stretch", () => {
      expect(lowered(MINOR_THEN_MAJOR)(4, C_MINOR)).toBe(MARGIN);
    });
  });

  describe("when the parallel key was taken more than the key hindsight away", () => {
    it("leaves the parallel key as it was", () => {
      expect(lowered(MAJOR_THEN_MINOR, { secondsApart: 8 })(4, C_MAJOR)).toBe(
        FAR_BEHIND,
      );
    });
  });

  describe("when the parallel key already falls within the margin", () => {
    it("keeps its own shortfall", () => {
      expect(lowered(MAJOR_THEN_MINOR, { behind: 3 })(4, C_MAJOR)).toBe(3);
    });
  });
});

/** C major for four segments, then C minor for eight, each segment a second long: C minor's flat third outweighs a change of key. */
function searchMajorThenMinor(): KeySearch {
  const scores = Array.from({ length: 12 }, (_, segment) => {
    const row = new Float64Array(KEY_COUNT).fill(-10);
    row[C_MAJOR] = segment < 4 ? 4 : 0;
    row[C_MINOR] = segment < 4 ? 0 : 4;
    return row;
  });
  let state = newKeySearch();
  let search: KeySearch | undefined;
  for (let count = 1; count <= scores.length; count++) {
    search = searchKeys(
      state,
      {
        count,
        scoreOf: (segment) => scores[segment] ?? new Float64Array(KEY_COUNT),
        stayingCreditOf: () => undefined,
        secondsAt: (segment) => segment,
        pitchClassesOf: () => 0,
        openingTonic: undefined,
      },
      0,
    );
    state = search.state;
  }
  return search as KeySearch;
}

describe("searchKeys", () => {
  describe("when the music moves from a major key to its parallel minor and stays there", () => {
    it("offers the major key over the minor stretch", () => {
      expect(shortfallAt(searchMajorThenMinor(), 10, C_MAJOR)).toBeCloseTo(
        MARGIN,
        4,
      );
    });

    it("keeps the minor key preferred over the stretch", () => {
      expect(preferredKeyAt(searchMajorThenMinor(), 10)).toBe(C_MINOR);
    });
  });
});
