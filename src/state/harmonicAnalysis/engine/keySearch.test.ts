import { describe, expect, it } from "vitest";
import { analyseKeys } from "#state/harmonicAnalysis/engine/keyAnalysisForTest.ts";
import {
  KEY_COUNT,
  keyScoresOf,
} from "#state/harmonicAnalysis/engine/keyProfiles.ts";
import {
  CHANGE_PENALTY,
  type KeySearch,
  keysThrough,
  newKeySearch,
  preferredKeyAt,
  type SegmentScores,
  searchKeys,
  shortfallAt,
} from "#state/harmonicAnalysis/engine/keySearch.ts";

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

function segmentsOf(scores: readonly Float64Array[]): SegmentScores {
  return {
    count: scores.length,
    scoreOf: (segment) => scores[segment] ?? new Float64Array(KEY_COUNT),
    secondsAt: (segment) => segment * SECONDS_APART,
    pitchClassesOf: () => 0,
  };
}

function searchesWithWindow(
  windowStartOf: (latest: number) => number,
): readonly KeySearch[] {
  let state = newKeySearch();
  return scoresByEvent.map((scores) => {
    const search = searchKeys(
      state,
      segmentsOf(scores),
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

  it("gives nothing before any segment is heard", () => {
    expect(searchKeys(newKeySearch(), segmentsOf([]), 0).segmentCount).toBe(0);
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
