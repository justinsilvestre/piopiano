import { describe, expect, it } from "vitest";
import { KEY_COUNT } from "#state/harmonicAnalysis/engine/layers/keys/keyProfiles.ts";
import {
  type KeySearch,
  newKeySearch,
  preferredKeyAt,
  searchKeys,
  shortfallAt,
} from "#state/harmonicAnalysis/engine/layers/keys/keySearch.ts";

const HOME = 0;
const AWAY = 7;
const SEGMENT_COUNT = 12;

/** The pitch classes of a C major triad, and of a D major triad, whose F♯ belongs to G major and not to C major. */
const C_TRIAD = (1 << 0) | (1 << 4) | (1 << 7);
const D_TRIAD = (1 << 2) | (1 << 6) | (1 << 9);
/** The pitch classes of a C minor triad, whose E♭ belongs to C minor and not to C major. */
const C_MINOR_TRIAD = (1 << 0) | (1 << 3) | (1 << 7);

type Passage = Readonly<{
  scores: readonly Float64Array[];
  pitchClasses: readonly number[];
  /** What staying in each key earns at each segment, if anything. */
  credits?: readonly (Float64Array | undefined)[];
}>;

/**
 * A passage in which every segment fits the home key, and the segments from the third to the sixth fit the key away from home by `gain` in all.
 * The key away is G major unless `away` gives another. Every other key fits nothing.
 * The first `marked` segments away sound `marking`, by default a D major triad, whose F♯ is not in C major; every other segment sounds a C major triad.
 */
function passageWithExcursion(
  gain: number,
  {
    first = 3,
    last = 6,
    marked = 2,
    away = AWAY,
    marking = D_TRIAD,
  }: Readonly<{
    first?: number;
    last?: number;
    marked?: number;
    away?: number;
    marking?: number;
  }> = {},
): Passage {
  return {
    scores: Array.from({ length: SEGMENT_COUNT }, (_, segment) => {
      const row = new Float64Array(KEY_COUNT).fill(-10);
      row[HOME] = 0;
      if (segment >= first && segment <= last)
        row[away] = gain / (last - first + 1);
      return row;
    }),
    pitchClasses: Array.from({ length: SEGMENT_COUNT }, (_, segment) =>
      segment >= first && segment < first + marked ? marking : C_TRIAD,
    ),
  };
}

/** Searches the segments heard one by one, with the window starting `windowLength` segments before the latest. */
function searchOneByOne(
  { scores, pitchClasses, credits = [] }: Passage,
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
        stayingCreditOf: (segment) => credits[segment],
        secondsAt: (segment) => segment * secondsApart,
        pitchClassesOf: (segment) => pitchClasses[segment] ?? 0,
        openingTonic: undefined,
      },
      Math.max(0, count - 1 - windowLength),
    );
    state = search.state;
  }
  return search as KeySearch;
}

describe("searchKeys", () => {
  describe("when the music goes to a key and returns within the memory of the key it left", () => {
    it("lets the return to the key left cost nothing", () => {
      expect(
        shortfallAt(searchOneByOne(passageWithExcursion(8), 1), 4, AWAY),
      ).toBeCloseTo(4, 4);
    });

    it("counts what staying in the key away earns within the excursion", () => {
      const credit = new Float64Array(KEY_COUNT);
      credit[AWAY] = 2;
      const passage = {
        ...passageWithExcursion(8),
        credits: [
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
          credit,
        ],
      };
      expect(shortfallAt(searchOneByOne(passage, 1), 4, AWAY)).toBeCloseTo(
        2,
        4,
      );
    });

    it("keeps the home key preferred", () => {
      const search = searchOneByOne(passageWithExcursion(8), 1);
      expect(
        Array.from({ length: SEGMENT_COUNT }, (_, segment) =>
          preferredKeyAt(search, segment),
        ),
      ).toEqual(Array.from({ length: SEGMENT_COUNT }, () => HOME));
    });

    it("keeps the shortfall once the window has passed the excursion", () => {
      expect(
        shortfallAt(searchOneByOne(passageWithExcursion(8), 1, 2), 4, AWAY),
      ).toBeCloseTo(4, 4);
    });

    it("charges the return where a free return would still leave the key beyond the margin", () => {
      expect(
        shortfallAt(searchOneByOne(passageWithExcursion(2), 1), 4, AWAY),
      ).toBeCloseTo(22, 4);
    });
  });

  describe("when the music returns after the key it left is forgotten", () => {
    it("charges the return", () => {
      expect(
        shortfallAt(searchOneByOne(passageWithExcursion(8), 25), 4, AWAY),
      ).toBeCloseTo(16, 4);
    });
  });

  describe("when the music has not returned", () => {
    it("charges the move away", () => {
      const passage = passageWithExcursion(8, { first: 8, last: 11 });
      expect(shortfallAt(searchOneByOne(passage, 1), 11, AWAY)).toBeCloseTo(
        4,
        4,
      );
    });
  });

  describe("when the excursion sounds no note of the new key that the old key lacks", () => {
    it("charges the return", () => {
      expect(
        shortfallAt(
          searchOneByOne(passageWithExcursion(8, { marked: 0 }), 1),
          4,
          AWAY,
        ),
      ).toBeCloseTo(16, 4);
    });
  });

  describe("when fewer than half of the excursion's segments sound such a note", () => {
    it("charges the return", () => {
      expect(
        shortfallAt(
          searchOneByOne(passageWithExcursion(8, { marked: 1 }), 1),
          6,
          AWAY,
        ),
      ).toBeCloseTo(16, 4);
    });
  });

  describe("when the music goes to the parallel key and returns", () => {
    it("lets the return cost nothing", () => {
      const C_MINOR = 12;
      const passage = passageWithExcursion(8, {
        away: C_MINOR,
        marking: C_MINOR_TRIAD,
      });
      expect(shortfallAt(searchOneByOne(passage, 1), 4, C_MINOR)).toBeCloseTo(
        4,
        4,
      );
    });
  });

  describe("when the key the music goes to is not closely related to the key it left", () => {
    it("charges the return", () => {
      const E_MAJOR = 4;
      const passage = passageWithExcursion(8, { away: E_MAJOR });
      expect(shortfallAt(searchOneByOne(passage, 1), 4, E_MAJOR)).toBeCloseTo(
        16,
        4,
      );
    });
  });

  describe("when the key left is not one the listener holds", () => {
    it("charges the return", () => {
      const D_MINOR = 14;
      const A_MAJOR = 9;
      const passage = passageWithExcursion(0, { marked: 0 });
      const scores = passage.scores.map((row, segment) => {
        const changed = Float64Array.from(row);
        changed[A_MAJOR] = -0.5;
        if (segment >= 3 && segment <= 6) changed[D_MINOR] = 2;
        return changed;
      });
      expect(
        shortfallAt(searchOneByOne({ ...passage, scores }, 1), 4, D_MINOR),
      ).toBeCloseTo(16, 4);
    });
  });
});
