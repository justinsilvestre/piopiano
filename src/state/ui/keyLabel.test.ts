import type { Key, Letter } from "#state/score/key.ts";
import type { Mode } from "#state/score/keySignature.ts";
import * as KeyLabel from "#state/ui/keyLabel.ts";

function key(letter: Letter, alteration: number, mode: Mode): Key {
  return { tonic: { letter, alteration }, mode };
}

describe("Ui.KeyLabel", () => {
  describe("keyName", () => {
    it("names the key the app worked out", () => {
      expect(KeyLabel.keyName(undefined, key("G", 0, "Major"))).toEqual(
        "G major",
      );
    });

    it("names the key the user chose over the one the app worked out", () => {
      expect(
        KeyLabel.keyName(
          { kind: "ChoseKey", ...key("E", 0, "Minor") },
          key("G", 0, "Major"),
        ),
      ).toEqual("E minor");
    });

    it("says there is no key when the user chose no key", () => {
      expect(
        KeyLabel.keyName({ kind: "ChoseNoKey" }, key("G", 0, "Major")),
      ).toEqual("No key");
    });

    it("gives nothing when the app found no key and the user chose none", () => {
      expect(KeyLabel.keyName(undefined, undefined)).toEqual(undefined);
    });
  });
});
