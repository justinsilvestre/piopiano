import { describe, expect, it } from "vitest";
import { analyseKeys } from "#state/harmonicAnalysis/engine/layers/keys/keyAnalysisForTest.ts";
import {
  KEY_COUNT,
  keyScoresOf,
} from "#state/harmonicAnalysis/engine/layers/keys/keyProfiles.ts";
import {
  CHANGE_PENALTY,
  KEY_MARGIN,
  type KeySearch,
  keysThrough,
  newKeySearch,
  preferredKeyAt,
  type SegmentScores,
  searchKeys,
  shortfallAt,
} from "#state/harmonicAnalysis/engine/layers/keys/keySearch.ts";

const maskOf = (...pitchClasses: readonly number[]) =>
  pitchClasses.reduce((mask, pitchClass) => mask | (1 << pitchClass), 0);

/** Seconds between the starts of segments, far enough apart that no key is still remembered at a return to it. */
const SECONDS_APART = 100;

/** Segments in C major, then G major, then A minor and back, each heard over two events: its first half, then all of it. */
const SEGMENT_MASKS = [
  [maskOf(0, 4), maskOf(0, 4, 7)],
  [maskOf(5, 9), maskOf(5, 9, 0, 2)],
  [maskOf(7, 11), maskOf(7, 11, 2, 5)],
  [maskOf(7), maskOf(7, 11, 2, 6)],
  [maskOf(2, 6), maskOf(2, 6, 9, 0)],
  [maskOf(7, 11), maskOf(7, 11, 2, 6)],
  [maskOf(9, 0), maskOf(9, 0, 4)],
  [maskOf(4, 8), maskOf(4, 8, 11, 2)],
  [maskOf(9), maskOf(9, 0, 4, 8)],
  [maskOf(5, 9, 0), maskOf(5, 9, 0, 4)],
  [maskOf(7, 11, 2), maskOf(7, 11, 2, 5)],
  [maskOf(0, 4), maskOf(0, 4, 7)],
] as const;

/** For each event, the scores of the segments heard by then, the latest as far as it has been heard. */
const scoresByEvent: readonly (readonly Float64Array[])[] =
  SEGMENT_MASKS.flatMap((halves, segment) =>
    halves.map((mask, half) => [
      ...SEGMENT_MASKS.slice(0, segment).map(([, full]) =>
        keyScoresOf({ pitchClasses: full, seconds: 3 }),
      ),
      keyScoresOf({ pitchClasses: mask, seconds: 1.5 * (half + 1) }),
    ]),
  );

/** Credits for staying in C major at the fourth segment and in A minor at the eighth, large enough to change the best labelling. */
const CREDITS = Array.from({ length: SEGMENT_MASKS.length }, (_, segment) => {
  if (segment !== 3 && segment !== 7) return undefined;
  const row = new Float64Array(KEY_COUNT);
  row[segment === 3 ? 0 : 21] = 20;
  return row;
});

function segmentsOf(
  scores: readonly Float64Array[],
  credits: readonly (Float64Array | undefined)[] = [],
  openingTonic: number | undefined = undefined,
): SegmentScores {
  return {
    count: scores.length,
    openingTonic,
    scoreOf: (segment) => scores[segment] ?? new Float64Array(KEY_COUNT),
    stayingCreditOf: (segment) => credits[segment],
    secondsAt: (segment) => segment * SECONDS_APART,
    pitchClassesOf: () => 0,
  };
}

/** The credits as heard once the given number of segments has been heard. */
type CreditsHeard = (count: number) => readonly (Float64Array | undefined)[];

function searchesWithWindow(
  windowStartOf: (latest: number) => number,
  credits: readonly (Float64Array | undefined)[] | CreditsHeard = [],
): readonly KeySearch[] {
  let state = newKeySearch();
  const creditsAt = typeof credits === "function" ? credits : () => credits;
  return scoresByEvent.map((scores) => {
    const search = searchKeys(
      state,
      segmentsOf(scores, creditsAt(scores.length)),
      windowStartOf(scores.length - 1),
    );
    state = search.state;
    return search;
  });
}

const preferredOf = (search: KeySearch) =>
  Array.from({ length: search.segmentCount }, (_, segment) =>
    preferredKeyAt(search, segment),
  );

/** Each key's smaller shortfall in a search over the whole passage with the credits and in one without them. */
const smallerShortfallsOf = (
  scores: readonly Float64Array[],
  credits: readonly (Float64Array | undefined)[],
) => {
  const plain = analyseKeys(scores, CHANGE_PENALTY).shortfall;
  return Array.from(
    analyseKeys(scores, CHANGE_PENALTY, credits).shortfall,
    (each, at) => Math.min(each, plain[at] ?? Infinity),
  );
};

const shortfallsOf = (search: KeySearch) =>
  Array.from({ length: search.segmentCount * KEY_COUNT }, (_, at) =>
    shortfallAt(search, Math.floor(at / KEY_COUNT), at % KEY_COUNT),
  );

describe("searchKeys", () => {
  describe("when the window covers every segment", () => {
    const searches = searchesWithWindow(() => 0);
    const analyses = scoresByEvent.map((scores) =>
      analyseKeys(scores, CHANGE_PENALTY),
    );

    it("prefers the keys of a search over the whole passage at every event", () => {
      expect(searches.map(preferredOf)).toEqual(
        analyses.map((analysis) => Array.from(analysis.preferred)),
      );
    });

    it("gives the shortfalls of a search over the whole passage at every event", () => {
      expect(searches.map(shortfallsOf)).toEqual(
        analyses.map((analysis) => Array.from(analysis.shortfall)),
      );
    });
  });

  describe("when the window moves on", () => {
    const searches = searchesWithWindow((latest) => Math.max(0, latest - 2));

    it("keeps the shortfalls of a passed segment as they stood when the window left it", () => {
      const left = searches.findIndex((search) => search.state.frozenCount > 0);
      expect(
        searches
          .slice(left)
          .map((search) => shortfallsOf(search).slice(0, KEY_COUNT)),
      ).toEqual(
        searches
          .slice(left)
          .map(() =>
            shortfallsOf(searches[left] as KeySearch).slice(0, KEY_COUNT),
          ),
      );
    });

    it("gives the shortfalls of a whole-passage search within the window", () => {
      const scores = scoresByEvent.at(-1) ?? [];
      const analysis = analyseKeys(scores, CHANGE_PENALTY);
      const first = scores.length - 3;
      expect(
        shortfallsOf(searches.at(-1) as KeySearch).slice(first * KEY_COUNT),
      ).toEqual(Array.from(analysis.shortfall.slice(first * KEY_COUNT)));
    });

    it("scores no more segments at an event than the window holds and the one it passed", () => {
      let state = newKeySearch();
      const visitedByEvent = scoresByEvent.map((scores) => {
        let visited = 0;
        const segments = segmentsOf(scores);
        const search = searchKeys(
          state,
          {
            ...segments,
            scoreOf: (segment) => {
              visited++;
              return segments.scoreOf(segment);
            },
          },
          Math.max(0, scores.length - 3),
        );
        state = search.state;
        return visited;
      });
      expect(Math.max(...visitedByEvent)).toBe(4);
    });
  });

  describe("when staying in a key earns a credit", () => {
    const analysesWithCredits = scoresByEvent.map((scores) =>
      analyseKeys(scores, CHANGE_PENALTY, CREDITS),
    );

    it("prefers the keys of a search over the whole passage with the credits at every event", () => {
      expect(searchesWithWindow(() => 0, CREDITS).map(preferredOf)).toEqual(
        analysesWithCredits.map((analysis) => Array.from(analysis.preferred)),
      );
    });

    it("gives each key the smaller of its shortfalls in whole-passage searches with the credits and without them at every event", () => {
      expect(searchesWithWindow(() => 0, CREDITS).map(shortfallsOf)).toEqual(
        scoresByEvent.map((scores) => smallerShortfallsOf(scores, CREDITS)),
      );
    });

    it("gives each key the smaller of its shortfalls in whole-passage searches with the credits and without them within a moving window", () => {
      const scores = scoresByEvent.at(-1) ?? [];
      const first = scores.length - 3;
      const searches = searchesWithWindow(
        (latest) => Math.max(0, latest - 2),
        CREDITS,
      );
      expect(
        shortfallsOf(searches.at(-1) as KeySearch).slice(first * KEY_COUNT),
      ).toEqual(smallerShortfallsOf(scores, CREDITS).slice(first * KEY_COUNT));
    });

    it("changes the best labelling", () => {
      expect(
        preferredOf(searchesWithWindow(() => 0, CREDITS).at(-1) as KeySearch),
      ).not.toEqual(
        preferredOf(searchesWithWindow(() => 0).at(-1) as KeySearch),
      );
    });

    it("does not credit a labelling that enters the key at the segment", () => {
      const scores = [
        new Float64Array(KEY_COUNT).fill(-20),
        new Float64Array(KEY_COUNT),
      ];
      (scores[0] as Float64Array)[2] = 10;
      const credit = new Float64Array(KEY_COUNT);
      credit[0] = 10;
      const search = searchKeys(
        newKeySearch(),
        segmentsOf(scores, [undefined, credit]),
        0,
      );
      expect(shortfallAt(search, 1, 0)).toBeCloseTo(CHANGE_PENALTY);
    });
  });

  describe("when a credit puts a key past the margin", () => {
    /** Two segments that favour C major over C♯ major by 3 each, with a credit for staying in C major large enough to put C♯ major past the margin. */
    const scores = [0, 1].map(() =>
      Float64Array.from({ length: KEY_COUNT }, (_, key) =>
        key === 0 ? 10 : key === 1 ? 7 : 0,
      ),
    );
    const credit = new Float64Array(KEY_COUNT);
    credit[0] = 3;

    it("keeps the key within the margin it holds without the credit", () => {
      const search = searchKeys(
        newKeySearch(),
        segmentsOf(scores, [undefined, credit]),
        0,
      );
      expect(shortfallAt(search, 1, 1)).toBeLessThanOrEqual(KEY_MARGIN);
    });
  });

  describe("when a credit is heard only after its segment is complete", () => {
    /** Each credit is heard once the two segments after its own have begun. */
    const lateCredits: CreditsHeard = (count) =>
      CREDITS.map((each, segment) => (count > segment + 2 ? each : undefined));

    it("gives each key the smaller of its shortfalls in whole-passage searches with the credits and without them", () => {
      expect(
        shortfallsOf(
          searchesWithWindow(() => 0, lateCredits).at(-1) as KeySearch,
        ),
      ).toEqual(smallerShortfallsOf(scoresByEvent.at(-1) ?? [], CREDITS));
    });

    it("gives the same result from a later state after an earlier one is stepped again with other credits", () => {
      const searches = searchesWithWindow(
        (latest) => Math.max(0, latest - 2),
        lateCredits,
      );
      const scores = scoresByEvent[16] ?? [];
      searchKeys(
        (searches[14] as KeySearch).state,
        segmentsOf(scoresByEvent[15] ?? []),
        (scoresByEvent[15]?.length ?? 0) - 3,
      );
      const again = searchKeys(
        (searches[15] as KeySearch).state,
        segmentsOf(scores, lateCredits(scores.length)),
        scores.length - 3,
      );
      expect(shortfallsOf(again)).toEqual(
        shortfallsOf(searches[16] as KeySearch),
      );
    });
  });

  it("gives the same result when stepped again from an earlier state", () => {
    const searches = searchesWithWindow((latest) => Math.max(0, latest - 2));
    const scores = scoresByEvent[10] ?? [];
    const again = searchKeys(
      (searches[9] as KeySearch).state,
      segmentsOf(scores),
      scores.length - 3,
    );
    expect(shortfallsOf(again)).toEqual(
      shortfallsOf(searches[10] as KeySearch),
    );
  });

  describe("when the opening tonic is known", () => {
    /** Two segments that favour G major, then C minor, over C major. */
    const scores = [
      Float64Array.from({ length: KEY_COUNT }, (_, key) =>
        key === 7 ? 10 : key === 0 ? 5 : 0,
      ),
      Float64Array.from({ length: KEY_COUNT }, (_, key) =>
        key === 12 ? 4 : 0,
      ),
    ];
    const opened = (tonic: number | undefined) =>
      searchKeys(newKeySearch(), segmentsOf(scores, [], tonic), 0);

    it("charges a labelling that begins away from it one change of key", () => {
      expect(preferredKeyAt(opened(0), 0)).toBe(0);
    });

    it("gives each key the smaller of its shortfalls in the search with the charge and in the search without it", () => {
      const charged = scores.map((row, segment) =>
        row.map((score, key) =>
          segment === 0 && key % 12 !== 0 ? score - CHANGE_PENALTY : score,
        ),
      );
      const plain = analyseKeys(scores, CHANGE_PENALTY).shortfall;
      expect(shortfallsOf(opened(0))).toEqual(
        Array.from(analyseKeys(charged, CHANGE_PENALTY).shortfall, (each, at) =>
          Math.min(each, plain[at] ?? Infinity),
        ),
      );
    });

    it("weighs again the segments heard before it was known", () => {
      const before = searchKeys(
        newKeySearch(),
        segmentsOf([...scores, new Float64Array(KEY_COUNT)]),
        0,
      );
      const after = searchKeys(
        before.state,
        segmentsOf([...scores, new Float64Array(KEY_COUNT)], [], 0),
        0,
      );
      expect(shortfallsOf(after)).toEqual(
        shortfallsOf(
          searchKeys(
            newKeySearch(),
            segmentsOf([...scores, new Float64Array(KEY_COUNT)], [], 0),
            0,
          ),
        ),
      );
    });

    it("leaves the state it was stepped from as it was", () => {
      const all = [...scores, new Float64Array(KEY_COUNT)];
      const before = searchKeys(newKeySearch(), segmentsOf(all), 0);
      searchKeys(before.state, segmentsOf(all, [], 0), 0);
      expect(
        shortfallsOf(searchKeys(before.state, segmentsOf(all), 0)),
      ).toEqual(shortfallsOf(before));
    });
  });

  it("gives nothing before any segment is heard", () => {
    expect(searchKeys(newKeySearch(), segmentsOf([]), 0).segmentCount).toBe(0);
  });

  describe("when two labellings score the same", () => {
    const scoresOf = (c: number, g: number) => {
      const row = new Float64Array(KEY_COUNT);
      row[0] = c;
      row[7] = g;
      return row;
    };
    const scores = [scoresOf(20, 0), scoresOf(5, 5), scoresOf(0, 20)];

    it("prefers the one that changes key later", () => {
      expect(
        preferredKeyAt(searchKeys(newKeySearch(), segmentsOf(scores), 0), 1),
      ).toBe(0);
    });
  });
});

/** The score of a labelling of the segments, less the cost of its changes of key. */
function scoreOfLabelling(
  scores: readonly Float64Array[],
  keys: Int8Array,
): number {
  let total = 0;
  keys.forEach((key, segment) => {
    total += scores[segment]?.[key] ?? 0;
    if (segment > 0 && keys[segment - 1] !== key) total -= CHANGE_PENALTY;
  });
  return total;
}

describe("keysThrough", () => {
  const scores = scoresByEvent.at(-1) ?? [];
  const search = searchKeys(newKeySearch(), segmentsOf(scores), 0);
  const best = scoreOfLabelling(
    scores,
    keysThrough(search, 0, preferredKeyAt(search, 0)),
  );

  it("gives a labelling with the key at the segment", () => {
    expect(keysThrough(search, 6, 21)[6]).toBe(21);
  });

  it("gives a labelling that falls behind the best by the key's shortfall there", () => {
    const keys = keysThrough(search, 6, 21);
    expect(best - scoreOfLabelling(scores, keys)).toBeCloseTo(
      shortfallAt(search, 6, 21),
      3,
    );
  });

  it("gives the best labelling through the preferred key", () => {
    expect(
      Array.from(keysThrough(search, 3, preferredKeyAt(search, 3))),
    ).toEqual(preferredOf(search));
  });
});
