import { ActionType } from "#state/app/actionType.ts";
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import type { PieceScore } from "#state/harmonicAnalysis/piecePassage.ts";
import type { PreparedPassage } from "#state/harmonicAnalysis/preparedPassage.ts";

/**
 * What comes back from reading and analysing a passage. Their types begin as the analysis page's do, since only that page uses them.
 * Each names the passage it is about, so that news of a passage no longer shown is ignored.
 */
export const analysisPassageActions = {
  harmonicAnalysisPassageLoaded: (passage: PreparedPassage) =>
    ({ type: ActionType.HARMONIC_ANALYSIS_PASSAGE_LOADED, passage }) as const,
  harmonicAnalysisPieceScoreRead: (pieceId: string, score: PieceScore) =>
    ({
      type: ActionType.HARMONIC_ANALYSIS_PIECE_SCORE_READ,
      pieceId,
      score,
    }) as const,
  harmonicAnalysisPassageProgressed: (name: string, soFar: Analysis) =>
    ({
      type: ActionType.HARMONIC_ANALYSIS_PASSAGE_PROGRESSED,
      name,
      soFar,
    }) as const,
  /** `seconds` is how long the analysis took. */
  harmonicAnalysisPassageAnalysed: (
    name: string,
    analysis: Analysis,
    seconds: number,
  ) =>
    ({
      type: ActionType.HARMONIC_ANALYSIS_PASSAGE_ANALYSED,
      name,
      analysis,
      seconds,
    }) as const,
  harmonicAnalysisPassageFailed: (name: string, reason: string) =>
    ({
      type: ActionType.HARMONIC_ANALYSIS_PASSAGE_FAILED,
      name,
      reason,
    }) as const,
};

export type AnalysisPassageAction = ReturnType<
  (typeof analysisPassageActions)[keyof typeof analysisPassageActions]
>;
