import type { ChosenKey } from "#state/score/key.ts";
import * as Key from "#state/score/key.ts";
import * as KeyPicker from "#state/ui/keyPicker.ts";

describe("Ui.KeyPicker", () => {
  describe("fromValue", () => {
    it("reads back every major and minor key from its option", () => {
      const chosen = Key.choices.map(
        (key) => ({ kind: "ChoseKey", ...key }) satisfies ChosenKey,
      );
      expect(
        chosen.map((choice) =>
          KeyPicker.fromValue(Key.choices, KeyPicker.toValue(choice)),
        ),
      ).toEqual(chosen);
    });

    it("reads back a choice of no key", () => {
      expect(
        KeyPicker.fromValue(
          Key.choices,
          KeyPicker.toValue({ kind: "ChoseNoKey" }),
        ),
      ).toEqual({ kind: "ChoseNoKey" });
    });

    it("reads the app's own key as no choice", () => {
      expect(
        KeyPicker.fromValue(Key.choices, KeyPicker.toValue(undefined)),
      ).toEqual(undefined);
    });

    it("tells apart keys spelled differently", () => {
      expect(KeyPicker.fromValue(Key.choices, "G♭ major")).toEqual({
        kind: "ChoseKey",
        tonic: { letter: "G", alteration: -1 },
        mode: "Major",
      });
    });
  });
});
