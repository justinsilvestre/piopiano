import * as Midi from "#state/midi.ts";
import * as InstrumentBadge from "#state/ui/instrumentBadge.ts";

function device(name: string): Midi.Device {
  return { id: `id-${name}`, name };
}

function connected(names: readonly string[]): Midi.State {
  return { ...Midi.unavailable, supported: true, inputs: names.map(device) };
}

describe("Ui.InstrumentBadge", () => {
  describe("toggle", () => {
    it("opens a closed menu", () => {
      expect(InstrumentBadge.toggle(InstrumentBadge.closed).open).toEqual(true);
    });

    it("forgets the new inputs once an open menu is closed", () => {
      expect(
        InstrumentBadge.toggle({ open: true, unseen: [device("Pads")] }).unseen,
      ).toEqual([]);
    });
  });

  describe("inputsChanged", () => {
    it("points out an input the user has never chosen", () => {
      expect(
        InstrumentBadge.inputsChanged(
          ["Piano"],
          connected(["Piano"]),
          connected(["Piano", "Pads"]),
          InstrumentBadge.closed,
        ).unseen,
      ).toEqual([device("Pads")]);
    });

    it("does not point out an input the user has chosen before", () => {
      expect(
        InstrumentBadge.inputsChanged(
          ["Piano"],
          connected([]),
          connected(["Piano"]),
          InstrumentBadge.closed,
        ).unseen,
      ).toEqual([]);
    });

    it("forgets a new input once it is disconnected", () => {
      expect(
        InstrumentBadge.inputsChanged([], connected(["Pads"]), connected([]), {
          open: false,
          unseen: [device("Pads")],
        }).unseen,
      ).toEqual([]);
    });
  });
});
