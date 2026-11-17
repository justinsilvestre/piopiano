import type { AppAction } from "#state/app/appAction.ts";
import type { AnalysisPassageEffect } from "#state/effects/analysisPassageEffects.ts";
import type { AssistantEffect } from "#state/effects/assistantEffects.ts";
import type { BuiltInEffect } from "#state/effects/builtInEffects.ts";
import type { FileEffect } from "#state/effects/fileEffects.ts";
import type { MidiEffect } from "#state/effects/midiEffects.ts";
import type { ScoreEffect } from "#state/effects/scoreEffects.ts";
import type { SoundEffect } from "#state/effects/soundEffects.ts";
import type { StorageEffect } from "#state/effects/storageEffects.ts";

/**
 * A side effect for the app to perform, described as data. Updates return these; the effects middleware performs them
 * once the new state is in place.
 */
export type Effect =
  | AppEffect
  | AnalysisPassageEffect
  | AssistantEffect
  | BuiltInEffect
  | FileEffect
  | MidiEffect
  | ScoreEffect
  | SoundEffect
  | StorageEffect;

/** The effects of the app as a whole: follow-up actions, timers, focus, the address, and the time zone. */
export type AppEffect =
  /** Dispatches an action once the current update has finished, so that other updates can react to a decision. */
  | { readonly type: "dispatch"; readonly action: AppAction }
  /** Dispatches an action after a number of milliseconds. */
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
