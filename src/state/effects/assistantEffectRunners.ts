import { actions } from "#state/app/appAction.ts";
import type { EffectRunners } from "#state/app/effectRunner.ts";
import type { AssistantEffect } from "#state/effects/assistantEffects.ts";

export const assistantEffectRunners = {
  listAssistantModels: ({ server }, { effects, dispatch }) => {
    void effects
      .listAssistantModels(server)
      .then((connection) =>
        dispatch(actions.assistantConnectionChecked(connection)),
      );
  },
  askAssistant: ({ requestId, chat }, { effects, dispatch }) => {
    effects.askAssistant(chat).then(
      (content) => dispatch(actions.assistantReplied(requestId, content)),
      () => dispatch(actions.assistantFailed(requestId)),
    );
  },
} satisfies EffectRunners<AssistantEffect>;
