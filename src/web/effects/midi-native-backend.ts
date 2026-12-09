import type { Device } from "#state/midi.ts";
import type { MidiBackend } from "#web/effects/midi.ts";

/** Calls a command of the desktop app's native side, as `invoke` from `@tauri-apps/api/core` does. */
type Invoke = (
  command: string,
  args?: Record<string, unknown>,
) => Promise<unknown>;

/** Listens to an event from the desktop app's native side, as `listen` from `@tauri-apps/api/event` does. */
type Listen = (
  event: string,
  handler: (event: { payload: unknown }) => void,
) => Promise<unknown>;

type Ports = { inputs: Device[]; outputs: Device[] };
type Message = { bytes: number[]; atEpochMs: number };
type SendFailure = { outputId: string; reason: string };

/**
 * Uses the MIDI system of the operating system through the desktop app's native side,
 * for web views without the Web MIDI API.
 * `record` is told of each request that fails, and of each message that could not be sent to its output.
 */
export function createNativeMidiBackend(
  invoke: Invoke,
  listen: Listen,
  record: (kind: string, detail: string) => void = () => {},
): MidiBackend {
  let ports: Ports = { inputs: [], outputs: [] };
  const request = (command: string, args: Record<string, unknown>) => {
    invoke(command, args).catch((reason) =>
      record("midi error", `${command}: ${String(reason)}`),
    );
  };

  return {
    async start(onChange, onMessage) {
      await listen("midi-ports-changed", (event) => {
        ports = event.payload as Ports;
        onChange();
      });
      await listen("midi-message", (event) => {
        const { bytes, atEpochMs } = event.payload as Message;
        onMessage(
          new Uint8Array(bytes),
          performanceMs(atEpochMs, performance.timeOrigin),
        );
      });
      await listen("midi-send-failed", (event) => {
        const { outputId, reason } = event.payload as SendFailure;
        record("midi error", `midi_send to ${outputId}: ${reason}`);
      });
      ports = (await invoke("midi_ports")) as Ports;
    },
    inputs: () => ports.inputs,
    outputs: () => ports.outputs,
    selectInput: (id) => request("midi_select_input", { id: id ?? null }),
    send: (outputId, bytes, atMs) =>
      request("midi_send", {
        outputId,
        bytes,
        atEpochMs:
          atMs === undefined ? null : epochMs(atMs, performance.timeOrigin),
      }),
  };
}

/**
 * Converts milliseconds since the Unix epoch to the `performance.now()` clock,
 * given the page's `performance.timeOrigin`.
 */
export function performanceMs(epochMs: number, timeOrigin: number) {
  return epochMs - timeOrigin;
}

/** Converts a time on the `performance.now()` clock to milliseconds since the Unix epoch. */
export function epochMs(performanceMs: number, timeOrigin: number) {
  return timeOrigin + performanceMs;
}
