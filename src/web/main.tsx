import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import { createAppStore } from "#state/app/createAppStore.ts";
import { App } from "#view/app/App.tsx";
import { createActionLog } from "#web/actionLog.ts";
import { createDiagnosticsLog, summarize } from "#web/diagnostics-log.ts";
import { epochMs } from "#web/effects/clocks.ts";
import { createWebMidiBackend } from "#web/effects/midi.ts";
import { createNativeMidiBackend } from "#web/effects/midi-native-backend.ts";
import "#web/score-sheet.ts";
import { describeState } from "#web/stateSummary.ts";
import { createScreenKeeper } from "#web/wake-lock.ts";
import { createWebEffects } from "#web/webEffects.ts";

/** How long the screen stays awake after the last note played on a MIDI instrument. */
const AWAKE_AFTER_PLAYING_MS = 2 * 60 * 1000;

/** How many recent events are kept for a feedback report. */
const DIAGNOSTICS_CAPACITY = 1000;
/** How much of each event is kept, since some carry whole scores. */
const DIAGNOSTICS_DETAIL_LENGTH = 300;

const diagnostics = createDiagnosticsLog(DIAGNOSTICS_CAPACITY);
const recordCall = (method: string, args: readonly unknown[]) =>
  diagnostics.record(
    "effect call",
    summarize({ method, args }, DIAGNOSTICS_DETAIL_LENGTH),
  );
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

const webMidiBackend = isTauri()
  ? null
  : createWebMidiBackend(diagnostics.record);
/** The desktop app's web views do not all offer Web MIDI, so it reaches MIDI through its native side. */
const midiBackend = isTauri()
  ? createNativeMidiBackend(invoke, listen, diagnostics.record)
  : webMidiBackend;

/** Browsers do not count MIDI input as interaction, so playing would otherwise let the screen sleep. */
const screenKeeper = createScreenKeeper(AWAKE_AFTER_PLAYING_MS);

const effects = createWebEffects(midiBackend, recordCall, (event) => {
  if (event.kind === "noteOn") screenKeeper.touch();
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
    effects.playMidi(
      { kind: "noteOn", midi, velocity },
      epochMs(performance.now()),
    ),
  noteOff: (midi) =>
    effects.playMidi({ kind: "noteOff", midi }, epochMs(performance.now())),
};

function describeMidiInputsForReport(): string[] {
  if (!midiBackend) return ["(Web MIDI unavailable)"];
  const lines =
    webMidiBackend?.describeInputs() ??
    midiBackend.inputs().map((input) => `${input.name} (${input.id})`);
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
