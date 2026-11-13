import { actions } from "#state/app/appAction.ts";
import type { EffectRunners } from "#state/app/effectRunner.ts";
import type { ScoreEffect } from "#state/effects/scoreEffects.ts";

export const scoreEffectRunners = {
  extractScore: ({ pieceId, score }, { effects, dispatch }) => {
    effects.extractScore(score).then(
      (extracted) => dispatch(actions.scoreExtracted(pieceId, extracted)),
      () => dispatch(actions.scoreExtractFailed(pieceId)),
    );
  },
  buildExcerpt: ({ requestId, score, excerpt }, { effects, dispatch }) => {
    effects.buildExcerpt(score, excerpt).then(
      (musicXml) => dispatch(actions.excerptBuilt(requestId, musicXml)),
      () => dispatch(actions.excerptFailed(requestId)),
    );
  },
} satisfies EffectRunners<ScoreEffect>;
