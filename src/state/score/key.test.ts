import { decodeValue } from "#core/decode.ts";
import { ok } from "#core/result.ts";
import type { ChosenKey, Letter } from "#state/score/key.ts";
import * as Key from "#state/score/key.ts";
import type { Mode } from "#state/score/keySignature.ts";

function key(letter: Letter, alteration: number, mode: Mode): Key.Key {
  return { tonic: { letter, alteration }, mode };
}

function roundTrip(chosen: ChosenKey) {
  return decodeValue(Key.chosenDecoder, Key.encodeChosen(chosen));
}

describe("Score.Key", () => {
  describe("isSameKey", () => {
    it("counts enharmonic spellings as the same key", () => {
      expect(
        Key.isSameKey(key("F", 1, "Major"), key("G", -1, "Major")),
      ).toEqual(true);
    });

    it("tells apart keys with the same tonic and different modes", () => {
      expect(Key.isSameKey(key("F", 1, "Major"), key("F", 1, "Minor"))).toEqual(
        false,
      );
    });
  });

  describe("encodeChosen and chosenDecoder", () => {
    it("round-trip a chosen key", () => {
      expect(roundTrip({ kind: "ChoseKey", ...key("F", 1, "Major") })).toEqual(
        ok({ kind: "ChoseKey", ...key("F", 1, "Major") }),
      );
    });

    it("round-trip a choice of no key", () => {
      expect(roundTrip({ kind: "ChoseNoKey" })).toEqual(
        ok({ kind: "ChoseNoKey" }),
      );
    });
  });
});
