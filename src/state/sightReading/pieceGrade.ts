/**
 * How hard a whole piece is to learn, as a grade from Initial to Grade 8 like the ABRSM repertoire grades,
 * together with the passage much harder than the rest, if it has one.
 */

import { idiv } from "#core/basics.ts";
import { sort, sortBy } from "#core/compare.ts";
import * as D from "#core/decode.ts";
import type { Json } from "#core/json.ts";
import { filterMap, maximum, member, uniqueBy } from "#core/list.ts";
import type { Analysis, Candidate } from "#state/sightReading/analysis.ts";
import * as Pattern from "#state/sightReading/pattern.ts";
import type { Reason } from "#state/sightReading/pieceGradeTable.ts";
import * as Table from "#state/sightReading/pieceGradeTable.ts";

/**
 * `grade` is the grade of most of the piece's measures: 0 for Initial, 1 to 8 for Grades 1 to 8, or `beyond` when it is beyond Grade 8.
 */
export type PieceGrade = Readonly<{
  grade: number;
  harderPassage: HarderPassage | undefined;
}>;

/**
 * A run of measures, counted from 0, that reaches a grade at least two above the piece's grade,
 * with what in it counts for a grade above the piece's: its patterns first, in catalog order, then its measurements.
 */
export type HarderPassage = Readonly<{
  grade: number;
  firstMeasure: number;
  lastMeasure: number;
  reasons: readonly Reason[];
}>;

/**
 * The grade that stands for "beyond Grade 8".
 */
export const beyond = Table.beyond;

/**
 * A grade's name, such as "Initial", "Grade 3", or "Beyond Grade 8".
 */
export function label(grade: number): string {
  if (grade >= beyond) return "Beyond Grade 8";
  if (grade <= 0) return "Initial";
  return `Grade ${grade}`;
}

/**
 * The piece's grade, or nothing when the analysis found no candidates.
 *
 * The grade is the lowest that covers at least 80% of the measures the candidates cover, so that a feature that appears only briefly does not set it.
 * A passage counts as much harder when it reaches two grades above that, since one grade of difference is within the estimate's error.
 */
export function ofAnalysis(analysis: Analysis): PieceGrade | undefined {
  const measures = measureGrades(analysis.candidates);
  const grades = sort(measures.map((measure) => measure.grade));
  // Four fifths of the measures, rounded up, in whole numbers so that no rounding error adds a measure.
  const covered = idiv(4 * grades.length + 4, 5);
  const grade = grades[Math.max(0, covered - 1)];
  return grade === undefined
    ? undefined
    : { grade, harderPassage: hardestPassage(grade, measures) };
}

type MeasureGrade = Readonly<{
  measure: number;
  grade: number;
  demands: readonly (readonly [Reason, number])[];
}>;

/**
 * Gives each measure the grade of the shortest candidates that contain it, and among those the lowest.
 *
 * Each candidate is graded by its measurements as written, since in the piece the notes tied in at its start are held, not struck as in an excerpt.
 * Candidates overlap and come in several lengths. A long candidate's grade is that of its hardest part,
 * so it says little about any one of its measures; the shortest candidate containing a measure is the closest look at it.
 * Among candidates of the same length, the one with the lowest grade is the one that best leaves out the harder measures around it.
 */
function measureGrades(candidates: readonly Candidate[]): MeasureGrade[] {
  const graded = candidates
    .map(asWritten)
    .map(
      (candidate) =>
        [
          [
            candidate.segment.lastMeasure - candidate.segment.firstMeasure,
            Table.ofCandidate(candidate),
          ],
          candidate,
        ] as const,
    );
  const claimed = new Map<number, MeasureGrade>();
  for (const [[, grade], candidate] of sortBy(([key]) => key, graded))
    claimMeasures(grade, candidate, claimed);
  return [...claimed.keys()]
    .sort((a, b) => a - b)
    .map((measure) => claimed.get(measure) as MeasureGrade);
}

function asWritten(candidate: Candidate): Candidate {
  const segment = candidate.segment;
  return {
    ...candidate,
    segment: {
      ...segment,
      longestLeap: segment.asWritten.longestLeap,
      notesPerMeasure: segment.asWritten.notesPerMeasure,
    },
  };
}

/** Adds the candidate's measures that no earlier candidate claimed to `claimed`, which belongs to the caller of `measureGrades` alone. */
function claimMeasures(
  grade: number,
  candidate: Candidate,
  claimed: Map<number, MeasureGrade>,
): void {
  let demands: ReturnType<typeof Table.demands> | undefined;
  for (
    let measure = candidate.segment.firstMeasure;
    measure <= candidate.segment.lastMeasure;
    measure++
  ) {
    if (claimed.has(measure)) continue;
    demands ??= Table.demands(candidate);
    claimed.set(measure, { measure, grade, demands });
  }
}

/**
 * The hardest run of consecutive measures at least two grades above the piece's grade: the one reaching the highest grade, and of those the longest.
 */
function hardestPassage(
  typical: number,
  measures: readonly MeasureGrade[],
): HarderPassage | undefined {
  const passages = runs(
    measures.filter((measure) => measure.grade >= typical + 2),
  ).map((run) => passageOf(typical, run));
  return sortBy(
    (passage) => [
      -passage.grade,
      passage.firstMeasure - passage.lastMeasure,
      passage.firstMeasure,
    ],
    passages,
  )[0];
}

function runs(measures: readonly MeasureGrade[]): MeasureGrade[][] {
  // Each run is built from its last measure to its first, and reversed at the end.
  const found: MeasureGrade[][] = [];
  for (let index = measures.length - 1; index >= 0; index--) {
    const measure = measures[index] as MeasureGrade;
    const current = found[found.length - 1];
    const next = current?.[current.length - 1];
    if (current !== undefined && next?.measure === measure.measure + 1)
      current.push(measure);
    else found.push([measure]);
  }
  return found.map((run) => run.reverse()).reverse();
}

function passageOf(
  typical: number,
  run: readonly MeasureGrade[],
): HarderPassage {
  const raising = run
    .flatMap((measure) => measure.demands)
    .filter(([, grade]) => grade > typical)
    .map(([reason]) => reason);
  const patterns = Pattern.catalog
    .filter((pattern) =>
      member({ kind: "PatternReason", value: pattern.id }, raising),
    )
    .map((pattern) => ({ kind: "PatternReason", value: pattern.id }) as const);
  const measurements = sortBy(
    measurementRank,
    uniqueBy(
      Table.reasonId,
      raising.filter((reason) => !isPatternReason(reason)),
    ),
  );
  return {
    grade: maximum(run.map((measure) => measure.grade)) ?? typical,
    firstMeasure: run[0]?.measure ?? 0,
    lastMeasure: run[run.length - 1]?.measure ?? 0,
    reasons: [...patterns, ...measurements],
  };
}

function isPatternReason(reason: Reason): boolean {
  return reason.kind === "PatternReason";
}

function measurementRank(reason: Reason): number {
  switch (reason.kind) {
    case "FastNotes":
      return 0;
    case "WideLeaps":
      return 1;
    case "LargeChords":
      return 2;
    case "IrregularTuplets":
      return 3;
    case "InKey":
      return 4;
    default:
      return 5;
  }
}

// ENCODING

/**
 * Writes a grade as its number, or, with a harder passage, as a list of the grade, the passage's grade, its first and last measures, and its reasons.
 * No grade is written as null.
 */
export function encode(pieceGrade: PieceGrade | undefined): Json {
  if (pieceGrade === undefined) return null;
  const { grade, harderPassage } = pieceGrade;
  if (harderPassage === undefined) return grade;
  return [
    grade,
    harderPassage.grade,
    harderPassage.firstMeasure,
    harderPassage.lastMeasure,
    ...harderPassage.reasons.map(Table.reasonId),
  ];
}

export const decoder: D.Decoder<PieceGrade | undefined> = D.oneOf<
  PieceGrade | undefined
>([
  D.map((grade): PieceGrade => ({ grade, harderPassage: undefined }), D.int),
  D.map(
    ({ grade, passageGrade, first, last, ids }): PieceGrade => ({
      grade,
      harderPassage: {
        grade: passageGrade,
        firstMeasure: first,
        lastMeasure: last,
        reasons: ids,
      },
    }),
    D.combine<{
      grade: number;
      passageGrade: number;
      first: number;
      last: number;
      ids: Reason[];
    }>({
      grade: D.index(0, D.int),
      passageGrade: D.index(1, D.int),
      first: D.index(2, D.int),
      last: D.index(3, D.int),
      ids: D.map(
        (ids: (string | undefined)[]) =>
          filterMap(
            (id) => (id === undefined ? undefined : Table.reasonFromId(id)),
            ids,
          ),
        D.list(D.maybe(D.string)),
      ),
    }),
  ),
  D.null_(undefined),
]);
