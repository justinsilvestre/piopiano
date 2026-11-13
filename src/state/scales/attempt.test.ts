import * as D from "#core/decode.ts";
import * as Attempt from "#state/scales/attempt.ts";

function attempt(
  kind: Attempt.Kind,
  timing: number | undefined,
): Attempt.Attempt {
  return {
    id: "a",
    itemId: "scale.c-major.right.1-octave",
    kind,
    level: 2,
    notes: 0.9,
    timing,
    flow: 1,
    tempoBpm: 66,
    startedAt: 99,
    durationMs: 12000,
  };
}

function roundTrip(value: Attempt.Attempt) {
  return D.decodeValue(Attempt.decoder, Attempt.encode(value));
}

describe("Scales.Attempt", () => {
  describe("when encoded and decoded", () => {
    it("returns a daily attempt unchanged", () => {
      expect(roundTrip(attempt("Daily", 0.8))).toEqual({
        ok: true,
        value: attempt("Daily", 0.8),
      });
    });

    it("returns an attempt played again unchanged", () => {
      expect(roundTrip(attempt("Again", 0.8))).toEqual({
        ok: true,
        value: attempt("Again", 0.8),
      });
    });

    it("returns a level-check attempt unchanged", () => {
      expect(roundTrip(attempt("LevelCheck", 0.8))).toEqual({
        ok: true,
        value: attempt("LevelCheck", 0.8),
      });
    });

    it("returns an attempt from a practice sitting unchanged", () => {
      expect(roundTrip(attempt("Practice", 0.8))).toEqual({
        ok: true,
        value: attempt("Practice", 0.8),
      });
    });

    it("returns an attempt played from the score unchanged", () => {
      expect(roundTrip(attempt("FromScore", 0.8))).toEqual({
        ok: true,
        value: attempt("FromScore", 0.8),
      });
    });

    it("returns an attempt without timing unchanged", () => {
      expect(roundTrip(attempt("Daily", undefined))).toEqual({
        ok: true,
        value: attempt("Daily", undefined),
      });
    });
  });
});
