import type { Middleware } from "redux";
import type { AppAction } from "#state/app/appAction.ts";
import type { Effects } from "#state/app/effects.ts";
import { type Subscription, subscriptionKey } from "#state/app/subscription.ts";

/**
 * Keeps the app's listeners in step with its state: after every action, starts the listeners for subscriptions
 * that are new and stops those for subscriptions that are gone.
 */
export function createSubscriptionsMiddleware<S>(
  effects: Effects,
  subscriptions: (state: S) => readonly Subscription[],
): Middleware<object, S> {
  const running = new Map<string, () => void>();
  return (api) => (next) => (action) => {
    const result = next(action);
    const wanted = new Map(
      subscriptions(api.getState()).map((sub) => [subscriptionKey(sub), sub]),
    );
    for (const [key, stop] of running)
      if (!wanted.has(key)) {
        stop();
        running.delete(key);
      }
    const dispatch = (followUp: AppAction) => api.dispatch(followUp);
    for (const [key, sub] of wanted)
      if (!running.has(key)) running.set(key, start(sub, effects, dispatch));
    return result;
  };
}

function start(
  sub: Subscription,
  effects: Effects,
  dispatch: (action: AppAction) => void,
): () => void {
  switch (sub.type) {
    case "every":
      return effects.every(sub.ms, () =>
        dispatch({ type: sub.actionType, now: effects.now() } as AppAction),
      );
    case "keyDown":
      return effects.listenToKeyDown(
        ({ key }) => key === sub.key && dispatch(sub.action),
      );
    case "anyKeyDown":
      return effects.listenToKeyDown((press) =>
        dispatch({ type: sub.actionType, ...press } as AppAction),
      );
    case "mediaQuery":
      return effects.listenToMediaQuery(sub.query, (matches) =>
        dispatch({ type: sub.actionType, matches } as AppAction),
      );
    case "mouseDownOutside":
      return effects.listenToMouseDown(
        (isInside) => isInside(sub.elementId) || dispatch(sub.action),
      );
  }
}
