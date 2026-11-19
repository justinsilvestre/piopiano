import { member } from "#core/list.ts";
import type { Result } from "#core/result.ts";
import { ok } from "#core/result.ts";
import { parse } from "#core/schema.ts";
import * as Fixtures from "#state/fixtures.ts";
import { handPart } from "#state/fixtures.ts";
import * as Key from "#state/score/key.ts";
import type { Candidate } from "#state/sightReading/analysis.ts";
import * as Analysis from "#state/sightReading/analysis.ts";
import * as PatternSet from "#state/sightReading/patternSet.ts";
import * as PieceIndex from "#state/sightReading/pieceIndex.ts";

const handFit = Fixtures.handFit;

const basics = ["key-c-major", "time-4-4", "quarter-notes"];

function mapOk<E, A, B>(
  change: (a: A) => B,
  result: Result<E, A>,
): Result<E, B> {
  return result.ok ? ok(change(result.value)) : result;
}

/**
 * Four measures of 4/4 in the major key of the given signature, in the right hand within a fifth.
 * Candidates in different keys have different music.
 */
function candidate(
  fifths: number,
  notesPerHand: number,
  patternIds: readonly string[],
): Candidate {
  return {
    segment: {
      firstMeasure: 4,
      lastMeasure: 7,
      hasPickup: false,
      rightRange: [66, 73],
      leftRange: undefined,
      longestLeap: 2,
      notesPerMeasure: 4,
      asWritten: { longestLeap: 2, notesPerMeasure: 4 },
      closure: 1,
      crossesSection: false,
      tiedIn: [],
      leadsOn: [],
    },
    patternIds,
    timeSignature: { beats: 4, beatType: 4 },
    fifths,
    key: Key.fromSignature("Major", fifths),
    maxNotesRight: notesPerHand,
    maxNotesLeft: 0,
    tempoBpm: 90,
    pitchClasses: 0xfff,
    handParts: undefined,
    rightHand: { ...handFit, measurePrints: [fifths, 1, 2, 3] },
    leftHand: undefined,
    busiestHalfNote: 2,
    fingerprint: fifths,
    longestIrregularTuplet: 0,
    variants: Analysis.noVariants,
  };
}

/**
 * A candidate that both hands play together, each within a fifth, the right hand a tune and the left an accompanying figure, with the given patterns in each hand's part alone.
 */
function bothHands(
  right: readonly string[],
  left: readonly string[],
): Candidate {
  const rightOnly = candidate(0, 1, [...basics, "hands-together", "staccato"]);
  return {
    ...rightOnly,
    segment: { ...rightOnly.segment, leftRange: [48, 55] },
    maxNotesLeft: 1,
    handParts: { right: handPart(right), left: handPart(left) },
    leftHand: {
      ...handFit,
      stepwiseShare: 0,
      measurePrints: [100, 101, 102, 103],
    },
  };
}

function changeFirstSame(prints: readonly number[]): number[] {
  const position = prints.findIndex((print) => print < 1000);
  return prints.map((print, index) =>
    index === position ? print + 1000 : print,
  );
}

/**
 * The candidate with the right hand's music changed in one more measure from the end, as when the piece plays the same tune again with another cadence.
 */
function withOtherCadence(given: Candidate): Candidate {
  const changed = (prints: readonly number[]) =>
    changeFirstSame([...prints].reverse()).reverse();
  return {
    ...given,
    fingerprint: given.fingerprint + 1,
    rightHand:
      given.rightHand === undefined
        ? undefined
        : {
            ...given.rightHand,
            measurePrints: changed(given.rightHand.measurePrints),
          },
  };
}

/**
 * The candidate with the left hand's music changed, as when the piece plays the same tune again over another accompaniment.
 */
function withOtherAccompaniment(given: Candidate): Candidate {
  return {
    ...given,
    fingerprint: given.fingerprint + 1,
    leftHand:
      given.leftHand === undefined
        ? undefined
        : {
            ...given.leftHand,
            measurePrints: given.leftHand.measurePrints.map(
              (print) => print + 10,
            ),
          },
  };
}

function withWholePatterns(
  patternIds: readonly string[],
  given: Candidate,
): Candidate {
  return { ...given, patternIds };
}

function crossing(given: Candidate): Candidate {
  return { ...given, segment: { ...given.segment, crossesSection: true } };
}

function laterBy(measures: number, given: Candidate): Candidate {
  return {
    ...given,
    segment: {
      ...given.segment,
      firstMeasure: given.segment.firstMeasure + measures,
      lastMeasure: given.segment.lastMeasure + measures,
    },
  };
}

function analysisOf(candidates: readonly Candidate[]): Analysis.Analysis {
  return { pieceId: "piece", analyserVersion: Analysis.version, candidates };
}

const indexed = PieceIndex.ofAnalysis(
  analysisOf([
    candidate(0, 1, basics),
    candidate(2, 1, ["key-d-major", "time-4-4", "quarter-notes"]),
  ]),
);

function fitsAt(
  level: number,
  pieceIndex: PieceIndex.PieceIndex,
): PieceIndex.Fit[] {
  return pieceIndex.excerpts
    .flatMap((excerpt) => excerpt.fits)
    .filter((fit) => fit.level === level);
}

function firstFitAt(
  level: number,
  pieceIndex: PieceIndex.PieceIndex,
): PieceIndex.Fit | undefined {
  return fitsAt(level, pieceIndex)[0];
}

function patternIdsOf(
  fit: PieceIndex.Fit | undefined,
): readonly string[] | undefined {
  return fit === undefined ? undefined : PatternSet.toIds(fit.patterns);
}

function firstMeasuresAtLevel1(pieceIndex: PieceIndex.PieceIndex): number[] {
  return pieceIndex.excerpts
    .filter((excerpt) => excerpt.fits.some((fit) => fit.level === 1))
    .map((excerpt) => excerpt.firstMeasure);
}

describe("SightReading.PieceIndex", () => {
  describe("ofAnalysis", () => {
    it("keeps the piece's grade", () => {
      expect(
        PieceIndex.ofAnalysis(
          analysisOf([
            candidate(2, 1, ["key-d-major", "time-4-4", "quarter-notes"]),
          ]),
        ).grade?.grade,
      ).toEqual(2);
    });

    it("leaves out a candidate that fits no level", () => {
      expect(
        PieceIndex.ofAnalysis(analysisOf([candidate(0, 9, basics)])).excerpts,
      ).toEqual([]);
    });

    it("leaves out a candidate that carries on into another section", () => {
      expect(
        PieceIndex.ofAnalysis(analysisOf([crossing(candidate(0, 1, basics))]))
          .excerpts,
      ).toEqual([]);
    });

    it("still grades the piece by a candidate that carries on into another section", () => {
      expect(
        PieceIndex.ofAnalysis(
          analysisOf([
            crossing(
              candidate(2, 1, ["key-d-major", "time-4-4", "quarter-notes"]),
            ),
          ]),
        ).grade?.grade,
      ).toEqual(2);
    });

    it("keeps only the first of candidates with the same music", () => {
      expect(
        PieceIndex.ofAnalysis(
          analysisOf([
            candidate(0, 1, basics),
            laterBy(8, candidate(0, 1, basics)),
          ]),
        ).excerpts.map((excerpt) => excerpt.firstMeasure),
      ).toEqual([4]);
    });

    it("offers a tune the piece plays again over another accompaniment once at a level", () => {
      expect(
        firstMeasuresAtLevel1(
          PieceIndex.ofAnalysis(
            analysisOf([
              bothHands(basics, basics),
              laterBy(8, withOtherAccompaniment(bothHands(basics, basics))),
            ]),
          ),
        ),
      ).toEqual([4]);
    });

    it("offers a tune the piece plays again with another cadence once at a level", () => {
      expect(
        firstMeasuresAtLevel1(
          PieceIndex.ofAnalysis(
            analysisOf([
              bothHands(basics, basics),
              laterBy(8, withOtherCadence(bothHands(basics, basics))),
            ]),
          ),
        ),
      ).toEqual([4]);
    });

    it("offers two tunes that differ in two measures", () => {
      expect(
        firstMeasuresAtLevel1(
          PieceIndex.ofAnalysis(
            analysisOf([
              bothHands(basics, basics),
              laterBy(
                8,
                withOtherCadence(withOtherCadence(bothHands(basics, basics))),
              ),
            ]),
          ),
        ),
      ).toEqual([4, 12]);
    });

    it("keeps a candidate whose music an earlier candidate that carries on into another section has", () => {
      expect(
        PieceIndex.ofAnalysis(
          analysisOf([
            crossing(candidate(0, 1, basics)),
            laterBy(8, candidate(0, 1, basics)),
          ]),
        ).excerpts.map((excerpt) => excerpt.firstMeasure),
      ).toEqual([12]);
    });

    it("keeps a candidate's measures", () => {
      const excerpt = indexed.excerpts[0];
      expect(
        excerpt === undefined
          ? undefined
          : [excerpt.firstMeasure, excerpt.lastMeasure],
      ).toEqual([4, 7]);
    });

    it("fits a candidate to Level 1 intact", () => {
      expect(firstFitAt(1, indexed)?.adaptations).toEqual([]);
    });

    it("records the patterns of a candidate transposed to fit Level 1", () => {
      expect(
        patternIdsOf(
          firstFitAt(
            1,
            PieceIndex.ofAnalysis(
              analysisOf([candidate(2, 1, ["key-d-major", "time-4-4"])]),
            ),
          ),
        ),
      ).toEqual(["key-c-major", "time-4-4"]);
    });

    it("records only the kept hand's patterns of a candidate fitted to Level 1 with one hand", () => {
      expect(
        patternIdsOf(
          firstFitAt(
            1,
            PieceIndex.ofAnalysis(
              analysisOf([bothHands(basics, [...basics, "staccato"])]),
            ),
          ),
        ),
      ).toEqual(["key-c-major", "time-4-4", "quarter-notes"]);
    });

    it("does not keep an accompanying hand alone when the melody's part does not fit Level 1", () => {
      expect(
        firstFitAt(
          1,
          PieceIndex.ofAnalysis(
            analysisOf([
              bothHands([...basics, "leaps-beyond-a-fifth"], basics),
            ]),
          ),
        ),
      ).toBeUndefined();
    });

    it("keeps one hand at Level 2 when the other hand's part does not fit", () => {
      expect(
        firstFitAt(
          2,
          PieceIndex.ofAnalysis(
            analysisOf([
              withWholePatterns(
                [...basics, "hands-together", "leaps-beyond-a-fifth"],
                bothHands(basics, [...basics, "leaps-beyond-a-fifth"]),
              ),
            ]),
          ),
        )?.adaptations,
      ).toEqual([{ kind: "OneHand", value: "RightHand" }]);
    });

    it("does not fit a candidate to Level 1 with one hand when its hands' patterns are not known", () => {
      expect(
        firstFitAt(
          1,
          PieceIndex.ofAnalysis(
            analysisOf([{ ...bothHands([], []), handParts: undefined }]),
          ),
        ),
      ).toBeUndefined();
    });

    it("also fits a candidate to a level transposed into a key the level adds", () => {
      expect(
        member(
          [
            {
              kind: "Transposed",
              semitones: 2,
              targetFifths: 2,
              mode: "Major",
            },
          ],
          fitsAt(
            2,
            PieceIndex.ofAnalysis(analysisOf([candidate(0, 1, basics)])),
          ).map((fit) => fit.adaptations),
        ),
      ).toEqual(true);
    });

    it("keeps the candidate's first way of fitting a level first", () => {
      expect(
        fitsAt(
          2,
          PieceIndex.ofAnalysis(analysisOf([candidate(0, 1, basics)])),
        )[0]?.adaptations,
      ).toEqual([]);
    });

    it("does not transpose a major candidate into a minor key the level adds", () => {
      expect(
        fitsAt(2, PieceIndex.ofAnalysis(analysisOf([candidate(0, 1, basics)])))
          .length,
      ).toEqual(2);
    });

    it("records the transposition that fits a candidate to Level 1", () => {
      expect(
        firstFitAt(
          1,
          PieceIndex.ofAnalysis(
            analysisOf([candidate(2, 1, ["key-d-major", "time-4-4"])]),
          ),
        )?.adaptations,
      ).toEqual([
        { kind: "Transposed", semitones: -2, targetFifths: 0, mode: "Major" },
      ]);
    });
  });

  describe("encode and decoder", () => {
    it("give back the same index", () => {
      expect(parse(PieceIndex.schema, PieceIndex.encode(indexed))).toEqual(
        ok(indexed),
      );
    });

    it("give back the Initial level and the last level among an excerpt's levels", () => {
      const atLevels = {
        ...indexed,
        excerpts: [
          {
            firstMeasure: 0,
            lastMeasure: 3,
            tempoBpm: 100,
            fits: [0, 1, 8].map((level) => ({
              level,
              adaptations: [],
              patterns: PatternSet.fromIds(basics),
            })),
          },
        ],
      };
      expect(
        mapOk(
          (index) =>
            index.excerpts.flatMap((excerpt) =>
              excerpt.fits.map((fit) => fit.level),
            ),
          parse(PieceIndex.schema, PieceIndex.encode(atLevels)),
        ),
      ).toEqual(ok([0, 1, 8]));
    });

    it("give no excerpts to an index stored by an earlier version", () => {
      expect(
        mapOk(
          (index) => index.excerpts,
          parse(PieceIndex.schema, {
            pieceId: "piece",
            analyserVersion: PieceIndex.version - 1,
            candidates: [],
          }),
        ),
      ).toEqual(ok([]));
    });
  });

  describe("excerptSchema", () => {
    it("gives each level of a group of levels its own fit", () => {
      expect(
        mapOk(
          (excerpt) => excerpt.fits.map((fit) => fit.level),
          parse(PieceIndex.excerptSchema, [0, 3, 100, 10, 0, 1, 1]),
        ),
      ).toEqual(ok([1, 3]));
    });

    it("reads the lowest bit as the Initial level", () => {
      expect(
        mapOk(
          (excerpt) => excerpt.fits.map((fit) => fit.level),
          parse(PieceIndex.excerptSchema, [0, 3, 100, 1, 0, 1, 1]),
        ),
      ).toEqual(ok([0]));
    });

    it("reads as many pattern numbers for each group as the group gives", () => {
      expect(
        mapOk(
          (excerpt) =>
            excerpt.fits.map((fit) => PatternSet.toIds(fit.patterns).length),
          parse(PieceIndex.excerptSchema, [0, 3, 100, 1, 0, 0, 2, 0, 1, 1]),
        ),
      ).toEqual(ok([0, 1]));
    });

    it("fails for an excerpt without its measures and tempo", () => {
      expect(parse(PieceIndex.excerptSchema, [0, 3]).ok).toEqual(false);
    });
  });
});
