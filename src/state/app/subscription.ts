import type { AppAction } from "#state/app/appAction.ts";

/**
 * An outside event the app listens to while the state asks for it, described as data.
 * The app works out its subscriptions from the state after every action, starting and stopping listeners as they change.
 */
export type Subscription =
  /** Dispatches `{ type: actionType, now }` every `ms` milliseconds, with the current time. */
  | {
      readonly type: "every";
      readonly ms: number;
      readonly actionType: AppAction["type"];
    }
  /** Dispatches the action when a key with the given `key` value is pressed anywhere on the page. */
  | {
      readonly type: "keyDown";
      readonly key: string;
      readonly action: AppAction;
    }
  /**
   * Dispatches `{ type: actionType, key, targetTagName }` for every key pressed on the page, for updates that decide
   * themselves which keys count. `targetTagName` is the tag name of the focused element, in capitals, if any.
   */
  | { readonly type: "anyKeyDown"; readonly actionType: AppAction["type"] }
  /** Dispatches `{ type: actionType, matches }` with whether the CSS media query matches, once at the start and whenever that changes. */
  | {
      readonly type: "mediaQuery";
      readonly query: string;
      readonly actionType: AppAction["type"];
    }
  /** Dispatches the action when the mouse is pressed outside the element with the given id, or when there is no such element. */
  | {
      readonly type: "mouseDownOutside";
      readonly elementId: string;
      readonly action: AppAction;
    };

/** A key that is the same for two subscriptions exactly when they describe the same listener. */
export function subscriptionKey(subscription: Subscription): string {
  return JSON.stringify(subscription);
}
