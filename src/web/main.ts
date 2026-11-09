import { Elm } from "../elm/Main.elm";
import { createAnalysisBridge } from "./bridges/analysis";
import { createAssistantBridge } from "./bridges/assistant";
import { createAudioBridge } from "./bridges/audio";
import { createBuiltInBridge } from "./bridges/built-in";
import { createExcerptBridge } from "./bridges/excerpt";
import { createFilesBridge } from "./bridges/files";
import { createMidiBridge, createWebMidiBackend } from "./bridges/midi";
import { createStorageBridge } from "./bridges/storage";
import type { Bridge, ElmApp, Incoming } from "./protocol";
import "./score-sheet";
import { createScreenKeeper } from "./wake-lock";

/** How long the screen stays awake after the last note played on a MIDI instrument. */
const AWAKE_AFTER_PLAYING_MS = 2 * 60 * 1000;

const midiBackend = createWebMidiBackend();

const app: ElmApp = Elm.Main.init({
  node: document.getElementById("app"),
  flags: {
    seed: crypto.getRandomValues(new Uint32Array(1))[0] ?? Date.now(),
    now: Date.now(),
    midiSupported: midiBackend !== null,
  },
});

const emit = (message: Incoming) => app.ports.receive.send(message);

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
    emit({ tag: "midi/noteOn", midi, velocity, at: Date.now() }),
  noteOff: (midi) => emit({ tag: "midi/noteOff", midi, at: Date.now() }),
};
