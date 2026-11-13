import { configureStore, type Middleware } from "@reduxjs/toolkit";
import { type AppAction, actions, isAppAction } from "#state/app/appAction.ts";
import { type Flags, init } from "#state/app/appState.ts";
import { createEffectsReducer } from "#state/app/createEffectsReducer.ts";
import type { Effects } from "#state/app/effects.ts";
import { createEffectsMiddleware } from "#state/app/effectsMiddleware.ts";
import { runEffect } from "#state/app/runEffect.ts";
import { subscriptions } from "#state/app/subscriptions.ts";
import { createSubscriptionsMiddleware } from "#state/app/subscriptionsMiddleware.ts";
import { update } from "#state/app/update.ts";
import * as Incoming from "#state/bridge/incoming.ts";

export type AppStore = ReturnType<typeof createAppStore>;

/**
 * Creates the app's store, which performs its effects through the given platform and listens to the bridges and the address.
 * `observers` are middleware that see every action first, such as a log.
 */
export function createAppStore(
  effects: Effects,
  flags: Flags,
  observers: readonly Middleware[] = [],
) {
  const [initialState, initialEffects] = init(
    flags,
    new URL(effects.currentUrl()),
  );
  const app = createEffectsReducer(update, initialState, isAppAction);
  const store = configureStore({
    reducer: app.reducer,
    // The state holds maps and sets, which these checks reject.
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({
        thunk: false,
        serializableCheck: false,
        immutableCheck: false,
      }).concat(
        ...observers,
        createEffectsMiddleware(effects, app.drainEffects),
        createSubscriptionsMiddleware(effects, subscriptions),
      ),
    devTools: true,
  });
  const dispatch = (action: AppAction) => store.dispatch(action);
  effects.subscribeToBridges((message) => {
    const decoded = Incoming.decode(message);
    dispatch(
      decoded.ok
        ? decoded.value
        : actions.appBridgeEventUndecodable(decoded.error),
    );
  });
  effects.subscribeToUrlChanges((url) => dispatch(actions.appUrlChanged(url)));
  effects.subscribeToInternalLinks((url) =>
    dispatch(actions.appLinkClicked(url)),
  );
  for (const effect of initialEffects) runEffect(effect, { effects, dispatch });
  return store;
}
