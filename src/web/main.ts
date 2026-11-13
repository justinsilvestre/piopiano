import { createAnalysisBridge } from "#web/bridges/analysis.ts";
import { createAssistantBridge } from "#web/bridges/assistant.ts";
import { createAudioBridge } from "#web/bridges/audio.ts";
import { createBuiltInBridge } from "#web/bridges/built-in.ts";
import { epochMs } from "#web/bridges/clocks.ts";
import { createExcerptBridge } from "#web/bridges/excerpt.ts";
import { createFilesBridge } from "#web/bridges/files.ts";
import { createMidiBridge, createWebMidiBackend } from "#web/bridges/midi.ts";
import { createStorageBridge } from "#web/bridges/storage.ts";
import { createDiagnosticsLog, summarize } from "#web/diagnostics-log.ts";
import { createElmTrace, ELM_TRACE_HOOK } from "#web/elm-trace.ts";
import type { Bridge, ElmApp, Incoming, Outgoing } from "#web/protocol.ts";
import { Elm } from "../elm/Main.elm";
import "#web/score-sheet.ts";
import { createScreenKeeper } from "#web/wake-lock.ts";

/** How long the screen stays awake after the last note played on a MIDI instrument. */
const AWAKE_AFTER_PLAYING_MS = 2 * 60 * 1000;

/** How many recent events are kept for a feedback report. */
const DIAGNOSTICS_CAPACITY = 1000;
/** How much of each message between Elm and the bridges is kept, since some carry whole scores. */
const DIAGNOSTICS_DETAIL_LENGTH = 300;
/** Messages too frequent to be worth keeping, since they would push everything else out of the log. */
const UNLOGGED_TAGS = new Set(["playback/position"]);

const diagnostics = createDiagnosticsLog(DIAGNOSTICS_CAPACITY);
const recordMessage = (kind: string, message: Incoming | Outgoing) => {
  if (UNLOGGED_TAGS.has(message.tag)) return;
  diagnostics.record(kind, summarize(message, DIAGNOSTICS_DETAIL_LENGTH));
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

const elmTrace = createElmTrace(diagnostics.record, DIAGNOSTICS_DETAIL_LENGTH);
if (import.meta.env.DEV)
  Object.assign(globalThis, { [ELM_TRACE_HOOK]: elmTrace.observe });

const midiBackend = createWebMidiBackend(diagnostics.record);

const app: ElmApp = Elm.Main.init({
  node: document.getElementById("app"),
  flags: {
    seed: crypto.getRandomValues(new Uint32Array(1))[0] ?? Date.now(),
    now: Date.now(),
    midiSupported: midiBackend !== null,
    isDev: import.meta.env.DEV,
  },
});

const emit = (message: Incoming) => {
  recordMessage("to elm", message);
  app.ports.receive.send(message);
};

/** Browsers do not count MIDI input as interaction, so playing would otherwise let the screen sleep. */
const screenKeeper = createScreenKeeper(AWAKE_AFTER_PLAYING_MS);
const emitMidi = (message: Incoming) => {
  if (message.tag === "midi/noteOn") screenKeeper.touch();
  emit(message);
};

const bridges: Bridge[] = [
  createStorageBridge(emit),
  createMidiBridge(midiBackend, emitMidi),
  createAudioBridge(midiBackend, emit),
  createFilesBridge(emit),
  createAssistantBridge(emit),
  createAnalysisBridge(emit),
  createExcerptBridge(emit),
  createBuiltInBridge(emit),
];

app.ports.send.subscribe(async (message) => {
  recordMessage("from elm", message);
  for (const bridge of bridges) {
    if (await bridge.handle(message)) return;
  }
  console.warn("No bridge handles", message);
});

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
    emit({
      tag: "midi/noteOn",
      midi,
      velocity,
      at: epochMs(performance.now()),
    }),
  noteOff: (midi) =>
    emit({ tag: "midi/noteOff", midi, at: epochMs(performance.now()) }),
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
      { title: "Elm model", lines: elmTrace.describeModel() },
    ]),
  );
