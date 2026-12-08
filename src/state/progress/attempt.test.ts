import { z } from "zod";
import { ok } from "#core/result.ts";
import { maybe, parse } from "#core/schema.ts";
import * as Attempt from "#state/progress/attempt.ts";

function attempt(
  mode: Attempt.Mode,
  timing: number | undefined,
): Attempt.Attempt {
  return {
    id: "a",
    pieceId: "p",
    sectionId: "s",
    mode,
    hands: "RightOnly",
    tempoPercent: 80,
    accuracy: 0.9,
    timing,
    wrongNotes: 2,
    stepsPlayed: 12,
    startedAt: 99,
    durationMs: 12000,
    mistakes: undefined,
    partialFrom: undefined,
  };
}

/** An attempt in which no note was played correctly. */
function unplayed(
  mode: Attempt.Mode,
  timing: number | undefined,
): Attempt.Attempt {
  return { ...attempt(mode, timing), accuracy: 0 };
}

function roundTrip(value: Attempt.Attempt) {
  return parse(Attempt.schema, Attempt.encode(value));
}

describe("Progress.Attempt", () => {
  describe("when encoded and decoded", () => {
    it("returns the same practice attempt", () => {
      expect(roundTrip(attempt("LearnMode", undefined))).toEqual(
        ok(attempt("LearnMode", undefined)),
      );
    });

    it("returns the same play attempt with its timing", () => {
      expect(roundTrip(attempt("PerformMode", 0.75))).toEqual(
        ok(attempt("PerformMode", 0.75)),
      );
    });
  });

  describe("when encoded with mistakes", () => {
    it("returns the same mistakes", () => {
      const withMistakes = {
        ...attempt("PerformMode", 0.75),
        mistakes: [{ step: 3, wrong: [61, 61], missed: [64] }],
      };
      expect(roundTrip(withMistakes)).toEqual(ok(withMistakes));
    });
  });

  describe("when encoded without mistakes", () => {
    it("leaves the mistakes field out", () => {
      expect(
        Object.keys(Attempt.encode(attempt("LearnMode", undefined)) as object),
      ).not.toContain("mistakes");
    });
  });

  describe("when encoded as partial", () => {
    it("returns a partial attempt", () => {
      const partial = {
        ...attempt("LearnMode", undefined),
        partialFrom: 3,
      } as const;
      expect(roundTrip(partial)).toEqual(ok(partial));
    });
  });

  describe("when encoded as covering its whole section", () => {
    it("leaves the partialFrom field out", () => {
      expect(
        Object.keys(Attempt.encode(attempt("LearnMode", undefined)) as object),
      ).not.toContain("partialFrom");
    });
  });

  describe("when encoded without timing", () => {
    it("leaves the timing field out", () => {
      expect(
        parse(
          maybe(
            z
              .object({ timing: z.unknown() })
              .transform((record) => record.timing),
          ),
          Attempt.encode(attempt("LearnMode", undefined)),
        ),
      ).toEqual(ok(undefined));
    });
  });

  describe("when decoding a record written before timing was recorded", () => {
    it("has no timing", () => {
      expect(
        parse(
          Attempt.schema.transform((decoded) => decoded.timing),
          {
            id: "a",
            pieceId: "p",
            sectionId: "s",
            mode: "practice",
            hands: "both",
            tempoPercent: 100,
            accuracy: 1,
            wrongNotes: 0,
            stepsPlayed: 3,
            startedAt: 0,
            durationMs: 10,
          },
        ),
      ).toEqual(ok(undefined));
    });
  });

  describe("when decoding a record written before mistakes were kept", () => {
    it("has no mistakes", () => {
      expect(
        parse(
          Attempt.schema.transform((decoded) => decoded.mistakes),
          Attempt.encode(attempt("LearnMode", undefined)),
        ),
      ).toEqual(ok(undefined));
    });
  });

  describe("when decoding a play record that scored timing although no note was correct", () => {
    it("has no timing", () => {
      expect(
        parse(
          Attempt.schema.transform((decoded) => decoded.timing),
          Attempt.encode(unplayed("PerformMode", 1)),
        ),
      ).toEqual(ok(undefined));
    });
  });
});
