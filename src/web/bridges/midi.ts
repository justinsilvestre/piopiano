import { epochMs } from "#web/bridges/clocks.ts";
import {
  describeMidiInputs,
  type InputAttachment,
} from "#web/bridges/midi-inputs-description.ts";
import type {
  Bridge,
  Device,
  Emit,
  MidiState,
  Outgoing,
} from "#web/protocol.ts";

/**
 * What the app needs from a MIDI system. The browser implementation below uses the Web MIDI API;
 * native mobile builds provide another implementation with the same shape.
 */
export type MidiBackend = {
  /** Starts listening. `onMessage` receives each message with the time it arrived, in milliseconds on the `performance.now()` clock. */
  start(
    onChange: () => void,
    onMessage: (bytes: Uint8Array, atMs: number) => void,
  ): Promise<void>;
  inputs(): Device[];
  outputs(): Device[];
  selectInput(id: string | null): void;
  /** Sends raw MIDI bytes to an output, at a time given in milliseconds on the `performance.now()` clock. */
  send(outputId: string, bytes: number[], atMs?: number): void;
};

export type NoteEvent =
  | { kind: "noteOn"; midi: number; velocity: number }
  | { kind: "noteOff"; midi: number };

/** Interprets a raw MIDI message as a key press or release, or nothing for other messages. */
export function parseNoteEvent(bytes: ArrayLike<number>): NoteEvent | null {
  const status = bytes[0];
  const midi = bytes[1];
  const velocity = bytes[2];
  if (status === undefined || midi === undefined) return null;
  const kind = status & 0xf0;
  if (kind === 0x90 && (velocity ?? 0) > 0)
    return { kind: "noteOn", midi, velocity: velocity ?? 0 };
  if (kind === 0x80 || kind === 0x90) return { kind: "noteOff", midi };
  return null;
}

export function createMidiBridge(
  backend: MidiBackend | null,
  emit: Emit,
): Bridge {
  let preferredInput: string | null = null;
  let error: string | null = null;

  const listenToResolvedInput = () => {
    if (backend) backend.selectInput(resolveInput(backend, preferredInput));
  };

  const report = () =>
    emit({
      tag: "midi/state",
      ...describeState(backend, preferredInput, error),
    });

  const onMessage = (bytes: Uint8Array, atMs: number) => {
    const event = parseNoteEvent(bytes);
    const at = epochMs(atMs);
    if (event?.kind === "noteOn")
      emit({
        tag: "midi/noteOn",
        midi: event.midi,
        velocity: event.velocity,
        at,
      });
    if (event?.kind === "noteOff")
      emit({ tag: "midi/noteOff", midi: event.midi, at });
  };

  const onDevicesChange = () => {
    listenToResolvedInput();
    report();
  };

  backend
    ?.start(onDevicesChange, onMessage)
    .catch((reason) => {
      error = reason instanceof Error ? reason.message : String(reason);
    })
    .finally(onDevicesChange);

  return {
    handle(message: Outgoing) {
      if (message.tag !== "midi/selectInput") return false;
      preferredInput = message.id;
      onDevicesChange();
      return true;
    },
  };
}

function describeState(
  backend: MidiBackend | null,
  preferred: string | null,
  error: string | null,
): MidiState {
  if (!backend)
    return {
      supported: false,
      inputs: [],
      outputs: [],
      activeInputId: null,
      error: null,
    };
  return {
    supported: true,
    inputs: backend.inputs(),
    outputs: backend.outputs(),
    activeInputId: resolveInput(backend, preferred),
    error,
  };
}

/** The preferred input when it is connected, otherwise the first one available. */
function resolveInput(
  backend: MidiBackend,
  preferred: string | null,
): string | null {
  const inputs = backend.inputs();
  return (
    inputs.find((input) => input.id === preferred)?.id ?? inputs[0]?.id ?? null
  );
}

/**
 * Uses the browser's Web MIDI API. When given `record`, it reports every raw message and device
 * change the browser delivers, including messages from inputs the app is not listening to.
 */
export function createWebMidiBackend(
  record: (kind: string, detail: string) => void = () => {},
): (MidiBackend & { describeInputs(): string[] }) | null {
  if (!("requestMIDIAccess" in navigator)) return null;
  let access: MIDIAccess | null = null;
  // Set only by `selectInput`; the bridge decides which input should be active.
  let activeInputId: string | null = null;
  let onMessage: (bytes: Uint8Array, atMs: number) => void = () => {};
  let onChange: () => void = () => {};
  const attached = new Map<string, InputAttachment>();

  const attachInputs = () => {
    if (!access) return;
    for (const input of access.inputs.values()) {
      const handler = (event: MIDIMessageEvent) => {
        const listening = input.id === activeInputId;
        record(
          "midi in",
          `${describePort(input)} [${[...(event.data ?? [])]}]${listening ? "" : " ignored"}`,
        );
        if (listening && event.data) onMessage(event.data, event.timeStamp);
      };
      input.onmidimessage = handler;
      attached.set(input.id, { port: input, handler });
    }
  };

  return {
    async start(change, message) {
      onChange = change;
      onMessage = message;
      access = await navigator.requestMIDIAccess({ sysex: false });
      attachInputs();
      access.onstatechange = (event) => {
        if (event.port) record("midi port", describePort(event.port));
        attachInputs();
        onChange();
      };
    },
    inputs: () => (access ? [...access.inputs.values()].map(toDevice) : []),
    outputs: () => (access ? [...access.outputs.values()].map(toDevice) : []),
    selectInput(id) {
      record("midi listen", String(id));
      activeInputId = id;
      attachInputs();
    },
    send(outputId, bytes, atMs) {
      access?.outputs.get(outputId)?.send(bytes, atMs);
    },
    describeInputs: () =>
      describeMidiInputs(
        access ? [...access.inputs.values()] : [],
        attached,
        activeInputId,
      ),
  };
}

function describePort(port: MIDIPort): string {
  return `${port.name} (${port.id}) ${port.state} ${port.connection}`;
}

function toDevice(port: MIDIPort): Device {
  return { id: port.id, name: port.name ?? port.manufacturer ?? "MIDI device" };
}
