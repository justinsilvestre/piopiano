import { actions } from "#state/app/appAction.ts";
import type { EffectRunners } from "#state/app/effectRunner.ts";
import type { FileEffect } from "#state/effects/fileEffects.ts";

export const fileEffectRunners = {
  pickScores: (_effect, { effects, dispatch }) => {
    void effects.pickScores().then(({ scores, rejections }) => {
      if (scores.length > 0) dispatch(actions.scoresPicked(scores));
      for (const rejection of rejections)
        dispatch(actions.fileRejected(rejection));
    });
  },
  pickBundle: (_effect, { effects, dispatch }) => {
    void effects.pickBundle().then((text) => {
      if (text !== undefined) dispatch(actions.bundlePicked(text));
    });
  },
  downloadFile: ({ name, text }, { effects }) =>
    effects.downloadFile(name, text),
  readDeclarations: ({ pieceId, musicXml }, { effects, dispatch }) => {
    void effects
      .readDeclarations(musicXml)
      .then((declared) =>
        dispatch(actions.declarationsRead(pieceId, declared)),
      );
  },
} satisfies EffectRunners<FileEffect>;
