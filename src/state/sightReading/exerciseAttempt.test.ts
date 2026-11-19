import { z } from "zod";
import type { Json } from "#core/json.ts";
import { ok } from "#core/result.ts";
import { parse, parseJson } from "#core/schema.ts";
import type { Kind } from "#state/sightReading/exerciseAttempt.ts";
import * as ExerciseAttempt from "#state/sightReading/exerciseAttempt.ts";

function attempt(kind: Kind): ExerciseAttempt.ExerciseAttempt {
  return {
    id: "a",
    exerciseId: "e",
    kind,
    notes: 0.9,
    timing: 0.75,
    flow: 1,
    patternResults: [
      {
        patternId: "scale-run",
        correct: 7,
        total: 8,
        signatureNotes: undefined,
      },
    ],
    tempoBpm: 72,
    startedAt: 99,
    durationMs: 12000,
  };
}

/** An attempt in which no note was played correctly. */
function unplayed(timing: number | undefined): ExerciseAttempt.ExerciseAttempt {
  return { ...attempt("Daily"), notes: 0, timing };
}

const allKinds = [
  "Daily",
  "Extra",
  "Stretch",
  "Repeat",
  "Placement",
  "LevelCheck",
] satisfies Kind[];

describe("ExerciseAttempt", () => {
  describe("when encoded and decoded", () => {
    it("returns the same attempt for every kind", () => {
      expect(
        allKinds.map((kind) =>
          parse(ExerciseAttempt.schema, ExerciseAttempt.encode(attempt(kind))),
        ),
      ).toEqual(allKinds.map((kind) => ok(attempt(kind))));
    });
  });

  describe("when encoded and decoded with a key's result", () => {
    it("keeps the count of the notes its signature alters", () => {
      const keyed = {
        ...attempt("Daily"),
        patternResults: [
          {
            patternId: "key-g-major",
            correct: 7,
            total: 8,
            signatureNotes: { correct: 1, total: 2 },
          },
        ],
      };
      expect(
        parse(ExerciseAttempt.schema, ExerciseAttempt.encode(keyed)),
      ).toEqual(ok(keyed));
    });
  });

  describe("when decoding a record without pattern results", () => {
    it("uses an empty list", () => {
      expect(
        parse(
          ExerciseAttempt.schema,
          withoutPatternResults(ExerciseAttempt.encode(attempt("Daily"))),
        ),
      ).toEqual(ok({ ...attempt("Daily"), patternResults: [] }));
    });
  });

  describe("when encoded and decoded without timing", () => {
    it("has no timing", () => {
      expect(
        parse(
          ExerciseAttempt.schema.transform((decoded) => decoded.timing),
          ExerciseAttempt.encode(unplayed(undefined)),
        ),
      ).toEqual(ok(undefined));
    });
  });

  describe("when decoding a record that scored timing although no note was correct", () => {
    it("has no timing", () => {
      expect(
        parse(
          ExerciseAttempt.schema.transform((decoded) => decoded.timing),
          ExerciseAttempt.encode(unplayed(1)),
        ),
      ).toEqual(ok(undefined));
    });
  });

  describe("when decoding an unknown kind", () => {
    it("fails", () => {
      expect(
        parseJson(
          ExerciseAttempt.schema,
          '{"id":"a","exerciseId":"e","kind":"bonus","notes":1,"timing":1,"flow":1,"tempoBpm":60,"startedAt":0,"durationMs":1}',
        ).ok,
      ).toEqual(false);
    });
  });
});

function withoutPatternResults(value: Json): Json {
  const decoded = parse(
    z.record(z.string(), z.unknown()).transform(Object.entries),
    value,
  );
  const pairs = decoded.ok ? decoded.value : [];
  return Object.fromEntries(
    pairs.filter(([name]) => name !== "patternResults"),
  ) as { [key: string]: Json };
}
