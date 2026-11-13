import { parse, parseJson } from "#core/schema.ts";
import * as Scales from "#state/scales.ts";

describe("Scales", () => {
  describe("when encoded and decoded", () => {
    it("returns the same record", () => {
      const scales = { level: 3, levelSetAt: 42, dailyGoal: 4 };
      expect(parse(Scales.schema, Scales.encode(scales))).toEqual({
        ok: true,
        value: scales,
      });
    });
  });

  describe("when decoded without a daily goal", () => {
    it("uses the default daily goal", () => {
      const result = parseJson(Scales.schema, '{"level": 0, "levelSetAt": 1}');
      expect(result.ok && result.value.dailyGoal).toEqual(
        Scales.defaultDailyGoal,
      );
    });
  });
});
