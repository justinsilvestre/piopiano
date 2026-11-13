import { describe, expect, it } from "vitest";
import type { Device, State } from "#state/midi.ts";
import {
  createMidiBridge,
  type MidiBackend,
  parseNoteEvent,
} from "#web/bridges/midi.ts";

describe("parseNoteEvent", () => {
  it("reads a note-on with velocity", () => {
    expect(parseNoteEvent([0x90, 60, 100])).toEqual({
      kind: "noteOn",
      midi: 60,
      velocity: 100,
    });
  });

  it("reads a note-on on another channel", () => {
    expect(parseNoteEvent([0x93, 60, 100])).toEqual({
      kind: "noteOn",
      midi: 60,
      velocity: 100,
    });
  });

  it("treats a note-on with zero velocity as a release", () => {
    expect(parseNoteEvent([0x90, 60, 0])).toEqual({
      kind: "noteOff",
      midi: 60,
    });
  });

  it("reads a note-off", () => {
    expect(parseNoteEvent([0x80, 62, 64])).toEqual({
      kind: "noteOff",
      midi: 62,
    });
  });

  it("ignores control changes such as the sustain pedal", () => {
    expect(parseNoteEvent([0xb0, 64, 127])).toBeNull();
  });

  it("ignores truncated messages", () => {
    expect(parseNoteEvent([0x90])).toBeNull();
  });
});

const other = { id: "other", name: "Other" } satisfies Device;
const piano = { id: "piano", name: "Piano" } satisfies Device;

async function setUpBridge(connected: Device[]) {
  const states: State[] = [];
  const pressed: { midi: number; at: number }[] = [];
  const listening: (string | undefined)[] = [];
  let devices = connected;
  let notifyChange = () => {};
  let deliverMessage = (_bytes: Uint8Array, _atMs: number) => {};
  const backend = {
    async start(onChange, onMessage) {
      notifyChange = onChange;
      deliverMessage = onMessage;
    },
    inputs: () => devices,
    outputs: () => [],
    selectInput: (id) => {
      listening.push(id);
    },
    send: () => {},
  } satisfies MidiBackend;
  const bridge = createMidiBridge(backend);
  bridge.subscribeToMidi({
    changed: (state) => states.push(state),
    noteOn: (midi, at) => pressed.push({ midi, at }),
    noteOff: () => {},
  });
  await Promise.resolve();
  await Promise.resolve();
  return {
    pressed,
    listening,
    choose: (id: string) => bridge.selectMidiInput(id),
    changeDevices(next: Device[]) {
      devices = next;
      notifyChange();
    },
    deliverMessage,
    lastListening: () => listening[listening.length - 1],
    lastReportedActive: () => states[states.length - 1]?.activeInputId,
  };
}

describe("createMidiBridge", () => {
  describe("when the preferred input disconnects and reconnects while another stays connected", () => {
    async function setUpReconnect() {
      const setup = await setUpBridge([other, piano]);
      setup.choose("piano");
      setup.changeDevices([other]);
      setup.changeDevices([other, piano]);
      return setup;
    }

    it("tells the backend to listen to the preferred input again", async () => {
      const { lastListening } = await setUpReconnect();
      expect(lastListening()).toBe("piano");
    });

    it("reports the preferred input as active", async () => {
      const { lastReportedActive } = await setUpReconnect();
      expect(lastReportedActive()).toBe("piano");
    });
  });

  describe("when devices change", () => {
    it("reports the input the backend was last told to listen to", async () => {
      const setup = await setUpBridge([other, piano]);
      setup.choose("piano");
      setup.changeDevices([other]);
      expect(setup.lastReportedActive()).toBe(setup.lastListening());
    });
  });

  describe("when a key is pressed", () => {
    it("reports the time the message arrived, in milliseconds since the epoch", async () => {
      const { deliverMessage, pressed } = await setUpBridge([piano]);
      deliverMessage(new Uint8Array([0x90, 60, 100]), 1234.4);
      expect(pressed).toEqual([
        { midi: 60, at: Math.round(performance.timeOrigin + 1234.4) },
      ]);
    });
  });

  describe("when it starts", () => {
    it("tells the backend to listen to the first input", async () => {
      const { lastListening } = await setUpBridge([other, piano]);
      expect(lastListening()).toBe("other");
    });
  });
});
