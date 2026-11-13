import type { Effects, KeyPress } from "#state/app/effects.ts";
import { createAnalysisBridge } from "#web/bridges/analysis.ts";
import { createAssistantBridge } from "#web/bridges/assistant.ts";
import { createAudioBridge } from "#web/bridges/audio.ts";
import { createBuiltInBridge } from "#web/bridges/built-in.ts";
import { createExcerptBridge } from "#web/bridges/excerpt.ts";
import { createFilesBridge } from "#web/bridges/files.ts";
import { createMidiBridge, type MidiBackend } from "#web/bridges/midi.ts";
import { createStorageBridge } from "#web/bridges/storage.ts";
import type { Bridge, Emit, Incoming, Outgoing } from "#web/protocol.ts";

/** The browser's effects, with a way to send the app a message as if a bridge had sent it. */
export type WebEffects = Effects & { readonly emit: Emit };

/** Which way a message between the app and the bridges went. */
export type Direction = "to app" | "from app";

/** How many animation frames focusing waits at most for the element to be shown. */
const FOCUS_FRAMES = 5;

/**
 * The app's effects in the browser: the bridges, the address bar and history, the clock, and the page's events.
 * `record` sees every message between the app and the bridges, and `onMidiMessage` every message from the MIDI instrument.
 */
export function createWebEffects(
  midiBackend: MidiBackend | null,
  record: (direction: Direction, message: Incoming | Outgoing) => void,
  onMidiMessage: Emit,
): WebEffects {
  const inbox = createInbox(record);
  const emitMidi: Emit = (message) => {
    onMidiMessage(message);
    inbox.emit(message);
  };
  const bridges: Bridge[] = [
    createStorageBridge(inbox.emit),
    createMidiBridge(midiBackend, emitMidi),
    createAudioBridge(midiBackend, inbox.emit),
    createFilesBridge(inbox.emit),
    createAssistantBridge(inbox.emit),
    createAnalysisBridge(inbox.emit),
    createExcerptBridge(inbox.emit),
    createBuiltInBridge(inbox.emit),
  ];
  return {
    emit: inbox.emit,
    send: (message) => {
      record("from app", message);
      void handle(bridges, message);
    },
    subscribeToBridges: inbox.subscribe,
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
  };
}

/** Passes messages from the bridges to the app, keeping those that arrive before the app listens. */
function createInbox(
  record: (direction: Direction, message: Incoming) => void,
) {
  let listener: ((message: Incoming) => void) | undefined;
  const waiting: Incoming[] = [];
  return {
    emit: (message: Incoming) => {
      record("to app", message);
      if (listener) listener(message);
      else waiting.push(message);
    },
    subscribe: (newListener: (message: Incoming) => void) => {
      listener = newListener;
      for (const message of waiting.splice(0)) newListener(message);
    },
  };
}

async function handle(bridges: readonly Bridge[], message: Outgoing) {
  for (const bridge of bridges) {
    if (await bridge.handle(message)) return;
  }
  console.warn("No bridge handles", message);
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
