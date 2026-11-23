import type { Effects, KeyPress } from "#state/app/effects.ts";
import type { AnalysisPassageEffects } from "#state/effects/analysisPassageEffects.ts";
import { createAnalysisWork } from "#web/effects/analysis-work.ts";
import { createAssistantEffects } from "#web/effects/assistant.ts";
import { createBuiltInEffects } from "#web/effects/built-in.ts";
import { createExcerptEffects } from "#web/effects/excerpt.ts";
import { createExtractionEffects } from "#web/effects/extraction.ts";
import { createFileEffects } from "#web/effects/files.ts";
import {
  createMidiEffects,
  type MidiBackend,
  type NoteEvent,
  type WebMidiEffects,
} from "#web/effects/midi.ts";
import { createSoundEffects } from "#web/effects/sound.ts";
import { createStorageEffects } from "#web/effects/storage.ts";

/** The browser's effects, with a way to play notes as if on the MIDI instrument. */
export type WebEffects = Effects & {
  readonly playMidi: WebMidiEffects["play"];
};

/** How many animation frames focusing waits at most for the element to be shown. */
const FOCUS_FRAMES = 5;

/**
 * The app's effects in the browser: storage, MIDI, sound, files, scores, the built-in pieces, the assistant,
 * the address bar and history, the clock, and the page's events.
 * `recordCall` sees every call the app makes on the devices and services it reaches, from storage to the assistant,
 * and `onInstrumentNote` every note played on the MIDI instrument.
 */
export function createWebEffects(
  midiBackend: MidiBackend | null,
  recordCall: (method: string, args: readonly unknown[]) => void,
  onInstrumentNote: (event: NoteEvent) => void,
): WebEffects {
  const midi = createMidiEffects(midiBackend, onInstrumentNote);
  const devices = {
    ...createStorageEffects(),
    ...midi,
    ...createSoundEffects(midiBackend),
    ...createFileEffects(),
    ...createExtractionEffects(),
    ...createExcerptEffects(),
    ...createBuiltInEffects(),
    ...analysisPassageEffects,
    ...createAssistantEffects(),
  };
  return {
    ...recordingCalls(devices, recordCall),
    playMidi: midi.play,
    currentUrl: () => window.location.href,
    pushUrl: (url) => window.history.pushState({}, "", url),
    replaceUrl: (url) => window.history.replaceState({}, "", url),
    loadUrl: (url) => window.location.assign(url),
    subscribeToUrlChanges: (listener) =>
      window.addEventListener("popstate", () => listener(window.location.href)),
    subscribeToInternalLinks: (listener) =>
      document.addEventListener("click", (event) => {
        const url = internalLinkUrl(event);
        if (url === undefined) return;
        event.preventDefault();
        listener(url);
      }),
    focus: (elementId) => focusWhenShown(elementId, FOCUS_FRAMES),
    zone: () => ({ offsetMinutes: -new Date().getTimezoneOffset() }),
    now: () => Date.now(),
    setTimer: (ms, callback) => {
      window.setTimeout(callback, ms);
    },
    every: (ms, callback) => {
      const timer = window.setInterval(callback, ms);
      return () => window.clearInterval(timer);
    },
    listenToKeyDown: (listener) =>
      listen("keydown", (event) => listener(keyPress(event))),
    listenToMouseDown: (listener) =>
      listen("mousedown", (event) =>
        listener((elementId) => isInside(event.target, elementId)),
      ),
    listenToMediaQuery,
  };
}

/** The same methods, telling `recordCall` about each call before making it. */
function recordingCalls<T extends object>(
  methods: T,
  recordCall: (method: string, args: readonly unknown[]) => void,
): T {
  const entries = Object.entries(methods).map(([method, implementation]) => [
    method,
    (...args: unknown[]) => {
      recordCall(method, args);
      return (implementation as (...args: unknown[]) => unknown)(...args);
    },
  ]);
  return Object.fromEntries(entries) as T;
}

/**
 * The address of a link within the app that a click follows, if the click should be handled by the app:
 * a plain left click on a link to the same origin that does not open elsewhere or download.
 */
function internalLinkUrl(event: MouseEvent): string | undefined {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey
  )
    return undefined;
  const anchor =
    event.target instanceof Element ? event.target.closest("a") : null;
  if (
    anchor === null ||
    !anchor.hasAttribute("href") ||
    anchor.hasAttribute("target") ||
    anchor.hasAttribute("download")
  )
    return undefined;
  const url = new URL(anchor.href, window.location.href);
  return url.origin === window.location.origin ? url.href : undefined;
}

/** Focuses the element once it is shown, waiting up to a number of animation frames for it. Resolves either way. */
function focusWhenShown(elementId: string, frames: number): Promise<void> {
  return new Promise((resolve) => {
    const attempt = (framesLeft: number) =>
      window.requestAnimationFrame(() => {
        const element = document.getElementById(elementId);
        if (element) element.focus();
        if (element || framesLeft <= 1) resolve();
        else attempt(framesLeft - 1);
      });
    attempt(frames);
  });
}

function listen<K extends "keydown" | "mousedown">(
  type: K,
  listener: (event: DocumentEventMap[K]) => void,
): () => void {
  document.addEventListener(type, listener);
  return () => document.removeEventListener(type, listener);
}

/**
 * Tells the listener whether the media query matches, then of every change.
 * The first call waits for a microtask, since the listener may dispatch while the subscriptions are still being started.
 */
function listenToMediaQuery(
  query: string,
  listener: (matches: boolean) => void,
): () => void {
  const list = window.matchMedia(query);
  const onChange = (event: MediaQueryListEvent) => listener(event.matches);
  let isListening = true;
  queueMicrotask(() => isListening && listener(list.matches));
  list.addEventListener("change", onChange);
  return () => {
    isListening = false;
    list.removeEventListener("change", onChange);
  };
}

function keyPress(event: KeyboardEvent): KeyPress {
  return {
    key: event.key,
    targetTagName:
      event.target instanceof Element ? event.target.tagName : undefined,
  };
}

/** Whether a node lies inside the element with the given id, found by following its parents and comparing their ids. */
function isInside(target: EventTarget | null, elementId: string): boolean {
  let node = target instanceof Node ? target : null;
  while (node !== null) {
    if (!(node instanceof Element)) return false;
    if (node.id === elementId) return true;
    node = node.parentNode;
  }
  return false;
}

/**
 * The analysis screen's work: reading a piece's score and working out its analysis, and, in development only, reading prepared passages.
 * The module that reads prepared passages is loaded only in development, so that a production build does not include it.
 */
const analysisPassageEffects: AnalysisPassageEffects = {
  ...createAnalysisWork(),
  loadAnalysisPassage: async (name) => {
    if (!import.meta.env.DEV)
      throw new Error("Prepared passages open only in development.");
    const module = await import("#web/effects/analysis-passages.ts");
    return module.loadAnalysisPassage(name);
  },
};
