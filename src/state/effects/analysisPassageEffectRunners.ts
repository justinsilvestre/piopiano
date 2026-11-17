import { parse } from "#core/schema.ts";
import { actions } from "#state/app/appAction.ts";
import type { EffectRunners } from "#state/app/effectRunner.ts";
import type { AnalysisPassageEffect } from "#state/effects/analysisPassageEffects.ts";
import { describeError } from "#state/effects/effectResults.ts";
import { preparedPassageSchema } from "#state/harmonicAnalysis/preparedPassage.ts";

export const analysisPassageEffectRunners = {
  loadAnalysisPassage: ({ name }, { effects, dispatch }) => {
    effects.loadAnalysisPassage(name).then(
      (passage) => {
        const decoded = parse(preparedPassageSchema, passage);
        dispatch(
          decoded.ok
            ? actions.harmonicAnalysisPassageLoaded(decoded.value)
            : actions.harmonicAnalysisPassageFailed(name, decoded.error),
        );
      },
      (error) =>
        dispatch(
          actions.harmonicAnalysisPassageFailed(name, describeError(error)),
        ),
    );
  },
  readAnalysisScore: ({ pieceId, score }, { effects, dispatch }) => {
    effects.readAnalysisScore(score).then(
      (read) => dispatch(actions.harmonicAnalysisPieceScoreRead(pieceId, read)),
      (error) =>
        dispatch(
          actions.harmonicAnalysisPassageFailed(pieceId, describeError(error)),
        ),
    );
  },
  analysePassage: ({ passage }, { effects, dispatch }) =>
    effects.analysePassage(passage, {
      progressed: (soFar) =>
        dispatch(
          actions.harmonicAnalysisPassageProgressed(passage.name, soFar),
        ),
      finished: (analysis, seconds) =>
        dispatch(
          actions.harmonicAnalysisPassageAnalysed(
            passage.name,
            analysis,
            seconds,
          ),
        ),
      failed: (error) =>
        dispatch(
          actions.harmonicAnalysisPassageFailed(
            passage.name,
            describeError(error),
          ),
        ),
    }),
  stopAnalysis: (_effect, { effects }) => effects.stopAnalysis(),
} satisfies EffectRunners<AnalysisPassageEffect>;
