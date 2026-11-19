import { member } from "#core/list.ts";
import { parse } from "#core/schema.ts";
import * as Fixtures from "#state/fixtures.ts";
import type { Analysis, Candidate } from "#state/sightReading/analysis.ts";
import { noVariants } from "#state/sightReading/analysis.ts";
import type {
  HarderPassage,
  PieceGrade as PieceGradeValue,
} from "#state/sightReading/pieceGrade.ts";
import * as PieceGrade from "#state/sightReading/pieceGrade.ts";
import type { Reason } from "#state/sightReading/pieceGradeTable.ts";

const patternReason = (value: string) =>
  ({ kind: "PatternReason", value }) as const satisfies Reason;
const fastNotes = { kind: "FastNotes" } as const satisfies Reason;
const wideLeaps = { kind: "WideLeaps" } as const satisfies Reason;
const irregularTuplets = { kind: "IrregularTuplets" } as const satisfies Reason;
const inKey = (fifths: number, mode: "Major" | "Minor") =>
  ({ kind: "InKey", value: [fifths, mode] }) as const satisfies Reason;

/**
 * A candidate over the given measures of 4/4 in C major, with single notes at a slow pace and the given patterns.
 */
function candidate(
  firstMeasure: number,
  lastMeasure: number,
  patternIds: readonly string[],
): Candidate {
  return {
    segment: {
      firstMeasure,
      lastMeasure,
      hasPickup: false,
      rightRange: [60, 67],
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
    fifths: 0,
    key: undefined,
    maxNotesRight: 1,
    maxNotesLeft: 0,
    tempoBpm: 100,
    pitchClasses: 0xfff,
    handParts: undefined,
    rightHand: Fixtures.handFit,
    leftHand: undefined,
    busiestHalfNote: 2,
    fingerprint: 0,
    longestIrregularTuplet: 0,
    variants: noVariants,
  };
}

function range(low: number, high: number): number[] {
  return Array.from({ length: high - low + 1 }, (_, index) => low + index);
}

/**
 * A piece of ten measures, each its own candidate, where the given measures have the given pattern.
 */
function tenMeasures(harder: readonly number[], patternId: string): Analysis {
  return analysisOf(
    range(0, 9).map((measure) =>
      member(measure, harder)
        ? candidate(measure, measure, ["quarter-notes", patternId])
        : candidate(measure, measure, ["quarter-notes"]),
    ),
  );
}

/**
 * A piece of ten measures, each its own candidate, whose excerpts strike a note tied in at their start with the given leap and notes per measure,
 * while the music as written holds it.
 */
function tiedInEveryMeasure(leap: number, notes: number): Analysis {
  return analysisOf(
    range(0, 9).map((measure) => {
      const plain = candidate(measure, measure, ["quarter-notes"]);
      return {
        ...plain,
        segment: {
          ...plain.segment,
          longestLeap: leap,
          notesPerMeasure: notes,
        },
      };
    }),
  );
}

function analysisOf(candidates: readonly Candidate[]): Analysis {
  return { pieceId: "piece", analyserVersion: 0, candidates };
}

function gradeOf(analysis: Analysis): number | undefined {
  return PieceGrade.ofAnalysis(analysis)?.grade;
}

function passageOf(analysis: Analysis): HarderPassage | undefined {
  return PieceGrade.ofAnalysis(analysis)?.harderPassage;
}

function roundTrip(pieceGrade: PieceGradeValue) {
  return parse(PieceGrade.schema, PieceGrade.encode(pieceGrade));
}

/** Ten single-measure candidates, those from measure 8 on changed by `change`. */
function withHarderEnd(change: (each: Candidate) => Candidate): Analysis {
  return analysisOf(
    range(0, 9)
      .map((measure) => candidate(measure, measure, ["quarter-notes"]))
      .map((each) => (each.segment.firstMeasure >= 8 ? change(each) : each)),
  );
}

describe("SightReading.PieceGrade", () => {
  describe("ofAnalysis", () => {
    it("gives no grade to a piece without candidates", () => {
      expect(gradeOf(analysisOf([]))).toEqual(undefined);
    });

    it("gives Initial to a piece with only patterns of the Initial level", () => {
      expect(gradeOf(tenMeasures([], "quarter-notes"))).toEqual(0);
    });

    it("gives Grade 1 to a piece with a Grade 1 pattern in every measure", () => {
      expect(
        gradeOf(tenMeasures(range(0, 9), "outside-five-finger-position")),
      ).toEqual(1);
    });

    it("is not raised by harder measures making up a fifth of the piece", () => {
      expect(gradeOf(tenMeasures([3, 8], "triplets"))).toEqual(0);
    });

    it("is raised by harder measures making up more than a fifth of the piece", () => {
      expect(gradeOf(tenMeasures([2, 3, 8], "triplets"))).toEqual(3);
    });

    it("takes each measure's grade from the shortest candidates that contain it", () => {
      expect(
        gradeOf(
          analysisOf([
            candidate(0, 7, ["triplets"]),
            candidate(0, 3, ["quarter-notes"]),
            candidate(4, 7, ["quarter-notes"]),
          ]),
        ),
      ).toEqual(0);
    });

    it("takes the lowest grade among the shortest candidates that contain a measure", () => {
      expect(
        gradeOf(
          analysisOf([
            candidate(0, 3, ["triplets"]),
            candidate(0, 3, ["quarter-notes"]),
          ]),
        ),
      ).toEqual(0);
    });

    it("measures leaps as written, holding a note tied in at a candidate's start", () => {
      expect(gradeOf(tiedInEveryMeasure(34, 4))).toEqual(0);
    });

    it("measures speed as written, holding a note tied in at a candidate's start", () => {
      expect(gradeOf(tiedInEveryMeasure(2, 64))).toEqual(0);
    });
  });

  describe("ofAnalysis, for a harder passage,", () => {
    it("finds no passage only one grade above the piece's grade", () => {
      expect(
        passageOf(tenMeasures([6, 7], "outside-five-finger-position")),
      ).toEqual(undefined);
    });

    it("gives the first and last measures of a passage two grades above", () => {
      const passage = passageOf(tenMeasures([6, 7], "octave-sign"));
      expect(passage && [passage.firstMeasure, passage.lastMeasure]).toEqual([
        6, 7,
      ]);
    });

    it("gives the grade the passage reaches", () => {
      expect(passageOf(tenMeasures([6, 7], "octave-sign"))?.grade).toEqual(4);
    });

    it("gives the patterns that raise the passage above the piece's grade", () => {
      expect(passageOf(tenMeasures([6, 7], "octave-sign"))?.reasons).toEqual([
        patternReason("octave-sign"),
      ]);
    });

    it("names fast notes when speed raises the passage", () => {
      const analysis = withHarderEnd((each) => ({
        ...each,
        segment: {
          ...each.segment,
          notesPerMeasure: 32,
          asWritten: { longestLeap: 2, notesPerMeasure: 32 },
        },
      }));
      expect(passageOf(analysis)?.reasons).toEqual([fastNotes]);
    });

    it("names wide leaps when leaps raise the passage", () => {
      const analysis = withHarderEnd((each) => ({
        ...each,
        segment: {
          ...each.segment,
          rightRange: [36, 67],
          longestLeap: 24,
          asWritten: { longestLeap: 24, notesPerMeasure: 4 },
        },
      }));
      expect(passageOf(analysis)?.reasons).toEqual([wideLeaps]);
    });

    it("names irregular tuplets when they raise the passage", () => {
      const analysis = withHarderEnd((each) => ({
        ...each,
        longestIrregularTuplet: 11,
      }));
      expect(passageOf(analysis)?.reasons).toEqual([irregularTuplets]);
    });

    it("names the key after the patterns when the key raises the passage", () => {
      const analysis = withHarderEnd((each) => ({
        ...each,
        fifths: -3,
        patternIds: ["quarter-notes", "sixteenth-notes"],
      }));
      expect(passageOf(analysis)?.reasons).toEqual([
        patternReason("sixteenth-notes"),
        inKey(-3, "Major"),
      ]);
    });

    it("keeps measures apart as separate passages", () => {
      const passage = passageOf(tenMeasures([2, 6], "octave-sign"));
      expect(passage && [passage.firstMeasure, passage.lastMeasure]).toEqual([
        2, 2,
      ]);
    });

    it("chooses the passage that reaches the highest grade", () => {
      const analysis = analysisOf([
        ...[0, 1, 2, 3, 4, 5, 7, 9].map((measure) =>
          candidate(measure, measure, ["quarter-notes"]),
        ),
        candidate(6, 6, ["spread-chords"]),
        candidate(8, 8, ["octave-sign"]),
      ]);
      expect(passageOf(analysis)?.firstMeasure).toEqual(8);
    });
  });

  describe("label", () => {
    it("names a grade", () => {
      expect(PieceGrade.label(3)).toEqual("Grade 3");
    });

    it("names the grade below the first", () => {
      expect(PieceGrade.label(0)).toEqual("Initial");
    });

    it("names the grade beyond the eighth", () => {
      expect(PieceGrade.label(PieceGrade.beyond)).toEqual("Beyond Grade 8");
    });
  });

  describe("encode and decoder", () => {
    it("give back a grade without a harder passage", () => {
      const pieceGrade = { grade: 3, harderPassage: undefined };
      expect(roundTrip(pieceGrade)).toEqual({ ok: true, value: pieceGrade });
    });

    it("give back the Initial grade", () => {
      const pieceGrade = { grade: 0, harderPassage: undefined };
      expect(roundTrip(pieceGrade)).toEqual({ ok: true, value: pieceGrade });
    });

    it("give back a passage raised by its key", () => {
      const pieceGrade = {
        grade: 0,
        harderPassage: {
          grade: 3,
          firstMeasure: 8,
          lastMeasure: 9,
          reasons: [inKey(-3, "Minor"), inKey(4, "Major")],
        },
      };
      expect(roundTrip(pieceGrade)).toEqual({ ok: true, value: pieceGrade });
    });

    it("give back a grade with a harder passage", () => {
      const pieceGrade = {
        grade: 3,
        harderPassage: {
          grade: 5,
          firstMeasure: 16,
          lastMeasure: 23,
          reasons: [
            patternReason("sixteenth-notes"),
            patternReason("triplets"),
            fastNotes,
          ],
        },
      };
      expect(roundTrip(pieceGrade)).toEqual({ ok: true, value: pieceGrade });
    });
  });
});
