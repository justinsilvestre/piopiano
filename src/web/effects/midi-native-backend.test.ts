import {
  createNativeMidiBackend,
  epochMs,
  performanceMs,
} from "#web/effects/midi-native-backend.ts";

const piano = { id: "20:0", name: "Piano" };
const synth = { id: "24:0", name: "Synth" };

/** A stand-in for the native side, which records commands and lets a test emit events. */
function fakeNativeSide(reject = false) {
  const calls: [string, unknown][] = [];
  const handlers = new Map<string, (event: { payload: unknown }) => void>();
  return {
    calls,
    invoke: async (command: string, args?: Record<string, unknown>) => {
      calls.push([command, args]);
      if (reject) throw "no MIDI system";
      return { inputs: [piano], outputs: [synth] };
    },
    listen: async (
      event: string,
      handler: (event: { payload: unknown }) => void,
    ) => {
      handlers.set(event, handler);
    },
    emit: (event: string, payload: unknown) =>
      handlers.get(event)?.({ payload }),
  };
}

async function startBackend(native = fakeNativeSide()) {
  const records: string[] = [];
  const backend = createNativeMidiBackend(
    native.invoke,
    native.listen,
    (kind, detail) => records.push(`${kind}: ${detail}`),
  );
  const changes: number[] = [];
  const messages: [number[], number][] = [];
  await backend.start(
    () => changes.push(changes.length),
    (bytes, atMs) => messages.push([[...bytes], atMs]),
  );
  return { backend, native, changes, messages, records };
}

describe("performanceMs", () => {
  it("subtracts the page's time origin from a time since the epoch", () => {
    expect(performanceMs(1_000_250, 1_000_000)).toBe(250);
  });
});

describe("epochMs", () => {
  it("adds the page's time origin to a time on the page's clock", () => {
    expect(epochMs(250, 1_000_000)).toBe(1_000_250);
  });
});

describe("createNativeMidiBackend", () => {
  it("has no inputs before it starts", () => {
    const native = fakeNativeSide();
    const backend = createNativeMidiBackend(native.invoke, native.listen);
    expect(backend.inputs()).toEqual([]);
  });

  it("lists the inputs the native side reports when it starts", async () => {
    const { backend } = await startBackend();
    expect(backend.inputs()).toEqual([piano]);
  });

  it("lists the outputs the native side reports when it starts", async () => {
    const { backend } = await startBackend();
    expect(backend.outputs()).toEqual([synth]);
  });

  it("rejects starting when the native side cannot list the ports", async () => {
    await expect(startBackend(fakeNativeSide(true))).rejects.toBe(
      "no MIDI system",
    );
  });

  describe("when the ports change", () => {
    it("lists the new inputs", async () => {
      const { backend, native } = await startBackend();
      native.emit("midi-ports-changed", { inputs: [], outputs: [synth] });
      expect(backend.inputs()).toEqual([]);
    });

    it("reports the change", async () => {
      const { native, changes } = await startBackend();
      native.emit("midi-ports-changed", { inputs: [], outputs: [] });
      expect(changes).toHaveLength(1);
    });
  });

  it("passes on a message with its arrival time on the page's clock", async () => {
    const { native, messages } = await startBackend();
    const atEpochMs = performance.timeOrigin + 500;
    native.emit("midi-message", { bytes: [0x90, 60, 80], atEpochMs });
    expect(messages).toEqual([[[0x90, 60, 80], 500]]);
  });

  it("asks the native side to listen to the selected input", async () => {
    const { backend, native } = await startBackend();
    backend.selectInput("20:0");
    expect(native.calls.at(-1)).toEqual(["midi_select_input", { id: "20:0" }]);
  });

  it("asks the native side to listen to no input when none is selected", async () => {
    const { backend, native } = await startBackend();
    backend.selectInput(undefined);
    expect(native.calls.at(-1)).toEqual(["midi_select_input", { id: null }]);
  });

  it("sends bytes with their time since the epoch", async () => {
    const { backend, native } = await startBackend();
    backend.send("24:0", [0x90, 60, 80], 500);
    expect(native.calls.at(-1)).toEqual([
      "midi_send",
      {
        outputId: "24:0",
        bytes: [0x90, 60, 80],
        atEpochMs: performance.timeOrigin + 500,
      },
    ]);
  });

  it("sends bytes without a time to be played at once", async () => {
    const { backend, native } = await startBackend();
    backend.send("24:0", [0x80, 60, 0]);
    expect(native.calls.at(-1)).toEqual([
      "midi_send",
      { outputId: "24:0", bytes: [0x80, 60, 0], atEpochMs: null },
    ]);
  });

  it("records a request the native side refuses", async () => {
    const native = fakeNativeSide(true);
    const records: string[] = [];
    const backend = createNativeMidiBackend(
      native.invoke,
      native.listen,
      (kind, detail) => records.push(`${kind}: ${detail}`),
    );
    backend.selectInput("20:0");
    await Promise.resolve();
    await Promise.resolve();
    expect(records).toEqual(["midi error: midi_select_input: no MIDI system"]);
  });

  it("records a message the native side could not send to its output", async () => {
    const { native, records } = await startBackend();
    native.emit("midi-send-failed", {
      outputId: "24:0",
      reason: "MIDI output 24:0 is not connected",
    });
    expect(records).toEqual([
      "midi error: midi_send to 24:0: MIDI output 24:0 is not connected",
    ]);
  });
});
