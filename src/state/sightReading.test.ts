import * as D from "#core/decode.ts";
import { ok } from "#core/result.ts";
import * as SightReading from "#state/sightReading.ts";

const custom = {
  level: 4,
  levelSetAt: 77,
  dailyGoal: 8,
  tempoPreference: "AsWritten",
  sources: "OwnPieces",
  playOtherHand: false,
} satisfies SightReading.SightReading;

describe("SightReading", () => {
  describe("when encoded and decoded", () => {
    it("returns the same record", () => {
      expect(
        D.decodeValue(SightReading.decoder, SightReading.encode(custom)),
      ).toEqual(ok(custom));
    });
  });

  describe("when decoding a record without options", () => {
    it("fills in the default options", () => {
      expect(
        D.decodeString(SightReading.decoder, '{"level": 3, "levelSetAt": 5}'),
      ).toEqual(
        ok({
          level: 3,
          levelSetAt: 5,
          dailyGoal: 5,
          tempoPreference: "Relaxed",
          sources: "OwnAndBuiltIn",
          playOtherHand: true,
        }),
      );
    });
  });

  describe("when decoding an unknown tempo preference", () => {
    it("fails", () => {
      const result = D.decodeString(
        SightReading.decoder,
        '{"level": 3, "levelSetAt": 5, "tempoPreference": "fast"}',
      );
      expect(result.ok ? result.value : undefined).toBeUndefined();
    });
  });

  describe("default", () => {
    it("starts at the Initial level with a goal of 5", () => {
      expect([
        SightReading.default_.level,
        SightReading.default_.dailyGoal,
      ]).toEqual([0, 5]);
    });
  });
});
