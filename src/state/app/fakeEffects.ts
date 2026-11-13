import type { Effects } from "#state/app/effects.ts";
import type { Incoming, Outgoing } from "#web/protocol.ts";

/** A platform that records what the app sends and lets a test play the bridges and the address bar. */
export function createFakeEffects() {
  const sent: Outgoing[] = [];
  let url = "https://piopiano.test/";
  let bridges: (message: Incoming) => void = () => {};
  let urlChanges: (url: string) => void = () => {};
  const effects: Effects = {
    send: (message) => sent.push(message),
    subscribeToBridges: (listener) => {
      bridges = listener;
    },
    currentUrl: () => url,
    pushUrl: (next) => {
      url = next;
    },
    replaceUrl: (next) => {
      url = next;
    },
    loadUrl: () => {},
    subscribeToUrlChanges: (listener) => {
      urlChanges = listener;
    },
    subscribeToInternalLinks: () => {},
    focus: () => Promise.resolve(),
    zone: () => ({ offsetMinutes: 60 }),
    now: () => 0,
    setTimer: () => {},
    every: () => () => {},
    listenToKeyDown: () => () => {},
    listenToMouseDown: () => () => {},
  };
  return {
    effects,
    sent,
    emit: (message: Incoming) => bridges(message),
    goTo: (next: string) => {
      url = next;
      urlChanges(next);
    },
  };
}
