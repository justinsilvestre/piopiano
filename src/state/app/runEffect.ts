import { type AppAction, actions } from "#state/app/appAction.ts";
import type { Effect } from "#state/app/effect.ts";
import type { Effects } from "#state/app/effects.ts";

export type EffectContext = {
  readonly effects: Effects;
  readonly dispatch: (action: AppAction) => void;
};

/** Performs one effect. Results come back as actions. */
export function runEffect(
  effect: Effect,
  { effects, dispatch }: EffectContext,
): void {
  switch (effect.type) {
    case "send":
      effects.send(effect.message);
      return;
    case "dispatch":
      dispatch(effect.action);
      return;
    case "delay":
      effects.setTimer(effect.ms, () => dispatch(effect.action));
      return;
    case "focus": {
      const { action } = effect;
      void effects
        .focus(effect.elementId)
        .then(() => action && dispatch(action));
      return;
    }
    // Changing the address reports the new one, as following a link or going back does.
    case "pushUrl":
      effects.pushUrl(effect.url);
      dispatch(actions.appUrlChanged(effects.currentUrl()));
      return;
    case "replaceUrl":
      effects.replaceUrl(effect.url);
      dispatch(actions.appUrlChanged(effects.currentUrl()));
      return;
    case "loadUrl":
      effects.loadUrl(effect.url);
      return;
    case "readZone":
      dispatch(actions.appZoneReceived(effects.zone()));
      return;
  }
}
