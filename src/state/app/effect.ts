import type { AppAction } from "#state/app/appAction.ts";
import type { Outgoing } from "#web/protocol.ts";

/**
 * A side effect for the app to perform, described as data. Updates return these; the effects middleware performs them
 * once the new state is in place.
 */
export type Effect =
  /** Sends a message to the bridges (storage, MIDI, audio, files, assistant, analysis, excerpts, built-in pieces). */
  | { readonly type: "send"; readonly message: Outgoing }
  /** Dispatches an action once the current update has finished, so that other updates can react to a decision. */
  | { readonly type: "dispatch"; readonly action: AppAction }
  /** Dispatches an action after a number of milliseconds, as Elm's `Process.sleep` followed by a message. */
  | { readonly type: "delay"; readonly ms: number; readonly action: AppAction }
  /** Moves keyboard focus to the element with the given id once it is shown, then dispatches the action, if any. */
  | {
      readonly type: "focus";
      readonly elementId: string;
      readonly action?: AppAction;
    }
  /** Adds an address to the browser's history and goes there. */
  | { readonly type: "pushUrl"; readonly url: string }
  /** Replaces the current address in the browser's history and goes there. */
  | { readonly type: "replaceUrl"; readonly url: string }
  /** Leaves the app for another address. */
  | { readonly type: "loadUrl"; readonly url: string }
  /** Reads the device's time zone and reports it with `appZoneReceived`. */
  | { readonly type: "readZone" };

export const send = (message: Outgoing) =>
  ({ type: "send", message }) as const satisfies Effect;
export const dispatch = (action: AppAction) =>
  ({ type: "dispatch", action }) as const satisfies Effect;
export const delay = (ms: number, action: AppAction) =>
  ({ type: "delay", ms, action }) as const satisfies Effect;
export const focus = (elementId: string, action?: AppAction) =>
  ({ type: "focus", elementId, action }) as const satisfies Effect;
export const pushUrl = (url: string) =>
  ({ type: "pushUrl", url }) as const satisfies Effect;
export const replaceUrl = (url: string) =>
  ({ type: "replaceUrl", url }) as const satisfies Effect;
export const loadUrl = (url: string) =>
  ({ type: "loadUrl", url }) as const satisfies Effect;
