import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import { createAppStore } from "#state/app/createAppStore.ts";
import { App } from "#view/app/App.tsx";
import { createActionLog } from "#web/actionLog.ts";
import { epochMs } from "#web/bridges/clocks.ts";
import { createWebMidiBackend } from "#web/bridges/midi.ts";
import { createDiagnosticsLog, summarize } from "#web/diagnostics-log.ts";
import type { Incoming, Outgoing } from "#web/protocol.ts";
import "#web/score-sheet.ts";
import { describeState } from "#web/stateSummary.ts";
import { createScreenKeeper } from "#web/wake-lock.ts";
import { createWebEffects, type Direction } from "#web/webEffects.ts";

/** How long the screen stays awake after the last note played on a MIDI instrument. */
const AWAKE_AFTER_PLAYING_MS = 2 * 60 * 1000;

/** How many recent events are kept for a feedback report. */
const DIAGNOSTICS_CAPACITY = 1000;
/** How much of each message between the app and the bridges is kept, since some carry whole scores. */
const DIAGNOSTICS_DETAIL_LENGTH = 300;
/** Messages too frequent to be worth keeping, since they would push everything else out of the log. */
const UNLOGGED_TAGS = new Set(["playback/position"]);

const diagnostics = createDiagnosticsLog(DIAGNOSTICS_CAPACITY);
const recordMessage = (direction: Direction, message: Incoming | Outgoing) => {
  if (UNLOGGED_TAGS.has(message.tag)) return;
  diagnostics.record(direction, summarize(message, DIAGNOSTICS_DETAIL_LENGTH));
};
window.addEventListener("error", (event) =>
  diagnostics.record("error", String(event.error ?? event.message)),
);
window.addEventListener("unhandledrejection", (event) =>
  diagnostics.record("error", String(event.reason)),
);

/** Keeps Space from scrolling the score view, where it starts and pauses the current mode instead. */
document.addEventListener("keydown", (event) => {
  if (
    event.key === " " &&
    event.target === document.body &&
    document.querySelector(".page-piece")
  )
    event.preventDefault();
});

const midiBackend = createWebMidiBackend(diagnostics.record);

/** Browsers do not count MIDI input as interaction, so playing would otherwise let the screen sleep. */
const screenKeeper = createScreenKeeper(AWAKE_AFTER_PLAYING_MS);

const effects = createWebEffects(midiBackend, recordMessage, (message) => {
  if (message.tag === "midi/noteOn") screenKeeper.touch();
});

const store = createAppStore(
  effects,
  {
    seed: crypto.getRandomValues(new Uint32Array(1))[0] ?? Date.now(),
    now: Date.now(),
    midiSupported: midiBackend !== null,
    isDev: import.meta.env.DEV,
  },
  import.meta.env.DEV
    ? [createActionLog(diagnostics.record, DIAGNOSTICS_DETAIL_LENGTH)]
    : [],
);

const root = document.getElementById("app");
if (root)
  createRoot(root).render(
    <Provider store={store}>
      <App />
    </Provider>,
  );

/** Lets automated tests and development tools play notes without a MIDI instrument. */
declare global {
  interface Window {
    piopiano: {
      noteOn(midi: number, velocity?: number): void;
      noteOff(midi: number): void;
    };
  }
}
window.piopiano = {
  noteOn: (midi, velocity = 80) =>
    effects.emit({
      tag: "midi/noteOn",
      midi,
      velocity,
      at: epochMs(performance.now()),
    }),
  noteOff: (midi) =>
    effects.emit({ tag: "midi/noteOff", midi, at: epochMs(performance.now()) }),
};

function describeMidiInputsForReport(): string[] {
  if (!midiBackend) return ["(Web MIDI unavailable)"];
  const lines = midiBackend.describeInputs();
  return lines.length > 0 ? lines : ["(no MIDI inputs)"];
}

if (import.meta.env.DEV)
  void import("#web/dev-feedback.ts").then(({ installFeedbackButton }) =>
    installFeedbackButton(diagnostics, () => [
      {
        title: "MIDI inputs",
        lines: describeMidiInputsForReport(),
      },
      {
        title: "App state",
        lines: describeState(store.getState(), DIAGNOSTICS_DETAIL_LENGTH),
      },
    ]),
  );
