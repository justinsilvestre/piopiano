/**
 * The analysis of a piece on the device, followed by working out its index, carried out a little at a time
 * so that a long piece does not hold up everything else.
 */
import type { Measure } from "#state/score/measure.ts";
import type { Step } from "#state/score/step.ts";
import type { Candidate } from "#state/sightReading/analysis.ts";
import * as Analysis from "#state/sightReading/analysis.ts";
import type { Excerpt } from "#state/sightReading/pieceIndex.ts";
import * as PieceIndex from "#state/sightReading/pieceIndex.ts";

export type Indexing =
  | Readonly<{ kind: "Analysing"; value: Analysis.Analysing }>
  | Readonly<{
      kind: "Fitting";
      analysis: Analysis.Analysis;
      remaining: readonly Candidate[];
      fitted: readonly Excerpt[];
    }>;

export type Progress =
  | Readonly<{ kind: "Unfinished"; value: Indexing }>
  | Readonly<{ kind: "Finished"; value: PieceIndex.PieceIndex }>;

/**
 * How many candidates `continue_` fits to the levels in one turn. At this amount, a turn takes a few tens of milliseconds for the longest built-in pieces.
 */
const candidatesPerTurn = 40;

export function begin(
  pieceId: string,
  measures: readonly Measure[],
  steps: readonly Step[],
): Indexing {
  return {
    kind: "Analysing",
    value: Analysis.begin(pieceId, measures, steps),
  };
}

export function pieceIdOf(indexing: Indexing): string {
  switch (indexing.kind) {
    case "Analysing":
      return Analysis.pieceIdOf(indexing.value);
    case "Fitting":
      return indexing.analysis.pieceId;
  }
}

/**
 * Takes the work a step further.
 */
export function continue_(indexing: Indexing): Progress {
  switch (indexing.kind) {
    case "Analysing": {
      const progress = Analysis.continue_(indexing.value);
      if (progress.kind === "Unfinished") {
        return {
          kind: "Unfinished",
          value: { kind: "Analysing", value: withoutKind(progress) },
        };
      }
      const analysis = withoutKind(progress);
      return {
        kind: "Unfinished",
        value: {
          kind: "Fitting",
          analysis,
          remaining: PieceIndex.candidatesToFit(analysis),
          fitted: [],
        },
      };
    }
    case "Fitting":
      return continueFitting(indexing);
  }
}

function withoutKind<T extends { kind: string }>(progress: T): Omit<T, "kind"> {
  const { kind: _kind, ...rest } = progress;
  return rest;
}

function continueFitting(
  fitting: Extract<Indexing, { kind: "Fitting" }>,
): Progress {
  if (fitting.remaining.length === 0) {
    return {
      kind: "Finished",
      value: PieceIndex.withExcerpts(
        fitting.analysis,
        [...fitting.fitted].reverse(),
      ),
    };
  }
  const taken = fitting.remaining.slice(0, candidatesPerTurn);
  return {
    kind: "Unfinished",
    value: {
      ...fitting,
      remaining: fitting.remaining.slice(candidatesPerTurn),
      fitted: [
        ...taken
          .flatMap((candidate) => {
            const excerpt = PieceIndex.excerptOf(candidate);
            return excerpt === undefined ? [] : [excerpt];
          })
          .reverse(),
        ...fitting.fitted,
      ],
    },
  };
}
