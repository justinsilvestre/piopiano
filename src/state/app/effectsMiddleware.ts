import type { Middleware } from "redux";
import type { AppAction } from "#state/app/appAction.ts";
import type { Effect } from "#state/app/effect.ts";
import type { Effects } from "#state/app/effects.ts";
import { runEffect } from "#state/app/runEffect.ts";

/** Performs the effects that updates queued, after each action has changed the state. */
export function createEffectsMiddleware(
  effects: Effects,
  drainEffects: () => readonly Effect[],
): Middleware {
  return (api) => (next) => (action) => {
    const result = next(action);
    const context = {
      effects,
      dispatch: (followUp: AppAction) => api.dispatch(followUp),
    };
    for (const effect of drainEffects()) runEffect(effect, context);
    return result;
  };
}
