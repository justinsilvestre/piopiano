/**
 * Reading the score of a passage for the analysis screen and working out its analysis on the device.
 * The passage is a piece from the library or, in development only, a passage prepared from the benchmark's reference set.
 */
import type { ScoreSource } from "#state/effects/scoreEffects.ts";
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import type { PieceScore } from "#state/harmonicAnalysis/piecePassage.ts";
import type { PreparedPassage } from "#state/harmonicAnalysis/preparedPassage.ts";

export type AnalysisPassageEffects = {
  /** Reads the prepared passage with the given name, as written. Only development has prepared passages. */
  loadAnalysisPassage(name: string): Promise<unknown>;
  /** Reads a piece's MusicXML and works out its steps and written measures. */
  readAnalysisScore(score: ScoreSource): Promise<PieceScore>;
  /**
   * Stops any analysis under way and works out the passage's analysis in short turns, so that the page stays usable meanwhile,
   * telling the listener of the analysis so far now and then, and of the whole analysis once done.
   */
  analysePassage(passage: PreparedPassage, listener: AnalysisListener): void;
  /** Stops the analysis under way, if any. */
  stopAnalysis(): void;
};

export type AnalysisListener = Readonly<{
  progressed: (soFar: Analysis) => void;
  /** Called with the whole analysis and how long it took to work out, in seconds. */
  finished: (analysis: Analysis, seconds: number) => void;
  failed: (error: unknown) => void;
}>;

export type AnalysisPassageEffect =
  | Readonly<{ type: "loadAnalysisPassage"; name: string }>
  | Readonly<{ type: "readAnalysisScore"; pieceId: string; score: ScoreSource }>
  | Readonly<{ type: "analysePassage"; passage: PreparedPassage }>
  | Readonly<{ type: "stopAnalysis" }>;

export const loadAnalysisPassage = (name: string) =>
  ({
    type: "loadAnalysisPassage",
    name,
  }) as const satisfies AnalysisPassageEffect;

export const readAnalysisScore = (pieceId: string, score: ScoreSource) =>
  ({
    type: "readAnalysisScore",
    pieceId,
    score,
  }) as const satisfies AnalysisPassageEffect;

export const analysePassage = (passage: PreparedPassage) =>
  ({
    type: "analysePassage",
    passage,
  }) as const satisfies AnalysisPassageEffect;

export const stopAnalysis = () =>
  ({ type: "stopAnalysis" }) as const satisfies AnalysisPassageEffect;
