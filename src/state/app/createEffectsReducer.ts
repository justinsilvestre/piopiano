import type { Action } from "redux";
import type { Update } from "#state/app/updated.ts";

/**
 * Turns an update into a Redux reducer. Redux reducers can only return state, so the effects each update returns
 * are kept on a private queue, which the effects middleware drains after every action.
 */
export function createEffectsReducer<S, A extends Action, E>(
  update: (state: S, action: A) => Update<S, E>,
  initialState: S,
  isHandled: (action: Action) => action is A,
) {
  let queue: E[] = [];
  return {
    reducer: (state: S = initialState, action: Action) => {
      if (!isHandled(action)) return state;
      const [nextState, effects] = update(state, action);
      queue.push(...effects);
      return nextState;
    },
    /** Removes and returns every effect queued since the previous drain. */
    drainEffects: () => {
      const drained = queue;
      queue = [];
      return drained;
    },
  };
}
