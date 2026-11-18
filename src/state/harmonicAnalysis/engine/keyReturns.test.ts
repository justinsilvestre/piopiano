import { describe, expect, it } from "vitest";
import { KEY_COUNT } from "#state/harmonicAnalysis/engine/keyProfiles.ts";
import {
  type KeySearch,
  newKeySearch,
  preferredKeyAt,
  searchKeys,
  shortfallAt,
} from "#state/harmonicAnalysis/engine/keySearch.ts";

const HOME = 0;
const AWAY = 7;
const SEGMENT_COUNT = 12;

/**
 * Scores in which every segment fits the home key, and the segments from the third to the sixth fit the key away from home by `gain` in all.
 * Every other key fits nothing.
 */
function scoresWithExcursion(
  gain: number,
  away: Readonly<{ first: number; last: number }> = { first: 3, last: 6 },
): readonly Float64Array[] {
  return Array.from({ length: SEGMENT_COUNT }, (_, segment) => {
    const row = new Float64Array(KEY_COUNT).fill(-10);
    row[HOME] = 0;
    if (segment >= away.first && segment <= away.last)
      row[AWAY] = gain / (away.last - away.first + 1);
    return row;
  });
}

/** Searches the segments heard one by one, with the window starting `windowLength` segments before the latest. */
function searchOneByOne(
  scores: readonly Float64Array[],
  secondsApart: number,
  windowLength = SEGMENT_COUNT,
): KeySearch {
  let state = newKeySearch();
  let search: KeySearch | undefined;
  for (let count = 1; count <= scores.length; count++) {
    search = searchKeys(
      state,
      {
        count,
        scoreOf: (segment) => scores[segment] ?? new Float64Array(KEY_COUNT),
        secondsAt: (segment) => segment * secondsApart,
      },
      Math.max(0, count - 1 - windowLength),
    );
    state = search.state;
  }
  return search as KeySearch;
}

describe("searchKeys", () => {
  describe("when the music goes to a key and returns within the memory of the key it left", () => {
    it("charges the excursion one change of key", () => {
      expect(
        shortfallAt(searchOneByOne(scoresWithExcursion(8), 1), 4, AWAY),
      ).toBeCloseTo(4, 4);
    });

    it("keeps the home key preferred", () => {
      const search = searchOneByOne(scoresWithExcursion(8), 1);
      expect(
        Array.from({ length: SEGMENT_COUNT }, (_, segment) =>
          preferredKeyAt(search, segment),
        ),
      ).toEqual(Array.from({ length: SEGMENT_COUNT }, () => HOME));
    });

    it("keeps the shortfall once the window has passed the excursion", () => {
      expect(
        shortfallAt(searchOneByOne(scoresWithExcursion(8), 1, 2), 4, AWAY),
      ).toBeCloseTo(4, 4);
    });

    it("charges both changes where one change would still leave the key beyond the margin", () => {
      expect(
        shortfallAt(searchOneByOne(scoresWithExcursion(2), 1), 4, AWAY),
      ).toBeCloseTo(22, 4);
    });
  });

  describe("when the music returns after the key it left is forgotten", () => {
    it("charges both changes of key", () => {
      expect(
        shortfallAt(searchOneByOne(scoresWithExcursion(8), 25), 4, AWAY),
      ).toBeCloseTo(16, 4);
    });
  });

  describe("when the music has not returned", () => {
    it("charges the one change made", () => {
      const scores = scoresWithExcursion(8, { first: 8, last: 11 });
      expect(shortfallAt(searchOneByOne(scores, 1), 11, AWAY)).toBeCloseTo(
        4,
        4,
      );
    });
  });
});
