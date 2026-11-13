import * as Midi from "#state/midi.ts";

function connected(names: readonly string[]): Midi.State {
  return {
    ...Midi.unavailable,
    supported: true,
    inputs: names.map((name) => ({ id: `id-${name}`, name })),
  };
}

describe("Midi", () => {
  describe("preferredInput", () => {
    it("picks the connected input chosen most recently", () => {
      expect(
        Midi.preferredInput(["Piano", "Pads"], connected(["Pads", "Piano"]))
          ?.name,
      ).toEqual("Piano");
    });

    it("skips chosen inputs that are not connected", () => {
      expect(
        Midi.preferredInput(["Piano", "Pads"], connected(["Synth", "Pads"]))
          ?.name,
      ).toEqual("Pads");
    });

    it("falls back to the first connected input", () => {
      expect(
        Midi.preferredInput(["Piano"], connected(["Synth", "Pads"]))?.name,
      ).toEqual("Synth");
    });
  });

  describe("newInputs", () => {
    it("lists inputs that were not connected before", () => {
      expect(
        Midi.newInputs(connected(["Piano"]), connected(["Piano", "Pads"])).map(
          (device) => device.name,
        ),
      ).toEqual(["Pads"]);
    });
  });
});
