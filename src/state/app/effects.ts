import type { Zone } from "#core/time.ts";
import type { AnalysisPassageEffects } from "#state/effects/analysisPassageEffects.ts";
import type { AssistantEffects } from "#state/effects/assistantEffects.ts";
import type { BuiltInEffects } from "#state/effects/builtInEffects.ts";
import type { FileEffects } from "#state/effects/fileEffects.ts";
import type { MidiEffects } from "#state/effects/midiEffects.ts";
import type { ScoreEffects } from "#state/effects/scoreEffects.ts";
import type { SoundEffects } from "#state/effects/soundEffects.ts";
import type { StorageEffects } from "#state/effects/storageEffects.ts";

/** A key press anywhere on the page. `targetTagName` is the tag name of the focused element, in capitals, if any. */
export type KeyPress = {
  readonly key: string;
  readonly targetTagName: string | undefined;
};

/** Every side effect the app can perform, and every outside event it can listen to. Each platform implements it. */
export interface Effects
  extends AnalysisPassageEffects,
    AssistantEffects,
    BuiltInEffects,
    FileEffects,
    MidiEffects,
    ScoreEffects,
    SoundEffects,
    StorageEffects {
  /** The current address. */
  currentUrl(): string;
  pushUrl(url: string): void;
  replaceUrl(url: string): void;
  loadUrl(url: string): void;
  /** Calls the listener when the user goes back or forward in the browser's history. */
  subscribeToUrlChanges(listener: (url: string) => void): void;
  /** Calls the listener when the user follows a link within the app, instead of loading the page it points to. */
  subscribeToInternalLinks(listener: (url: string) => void): void;
  focus(elementId: string): Promise<void>;
  zone(): Zone;
  now(): number;
  /** Calls `callback` after `ms` milliseconds. */
  setTimer(ms: number, callback: () => void): void;
  /** Calls `callback` every `ms` milliseconds until the returned function is called. */
  every(ms: number, callback: () => void): () => void;
  /** Calls the listener for every key pressed on the page until the returned function is called. */
  listenToKeyDown(listener: (press: KeyPress) => void): () => void;
  /**
   * Calls the listener for every mouse press on the page until the returned function is called,
   * with a function that tells whether the press was inside the element with a given id.
   */
  listenToMouseDown(
    listener: (isInside: (elementId: string) => boolean) => void,
  ): () => void;
  /**
   * Calls the listener with whether the CSS media query matches, soon after the call and then whenever that changes,
   * until the returned function is called.
   */
  listenToMediaQuery(
    query: string,
    listener: (matches: boolean) => void,
  ): () => void;
}
