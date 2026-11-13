import type { AppAction } from "#state/app/appAction.ts";
import type { Effects } from "#state/app/effects.ts";

export type EffectContext = {
  readonly effects: Effects;
  readonly dispatch: (action: AppAction) => void;
};

/** Performs one kind of effect, reporting any result as an action. */
export type EffectRunner<E> = (effect: E, context: EffectContext) => void;

/** One runner for each type of effect in the union, given the effect of that type. */
export type EffectRunners<E extends { readonly type: string }> = {
  readonly [T in E["type"]]: EffectRunner<Extract<E, { readonly type: T }>>;
};
