import { z } from "zod";
import type { Json } from "#core/json.ts";
import { ok } from "#core/result.ts";
import { parse, parseJson } from "#core/schema.ts";
import * as Exercise from "#state/sightReading/exercise.ts";

const exercise = {
  id: "e",
  pieceId: "p",
  firstMeasure: 2,
  lastMeasure: 5,
  adaptations: [
    { kind: "Transposed", semitones: -2, targetFifths: -1, mode: "Major" },
    { kind: "OneHand", value: "RightHand" },
    { kind: "OctaveShift", hand: "LeftHand", octaves: 1 },
    { kind: "ThinnedChords" },
    { kind: "OrnamentsRemoved" },
    { kind: "Augmented" },
    { kind: "TopVoiceOnly" },
  ],
  level: 3,
  patternIds: ["scale-run"],
  tempoBpm: 72,
  musicXml: "<score-partwise/>",
  createdAt: 1234,
} satisfies Exercise.Exercise;

describe("SightReading.Exercise", () => {
  describe("when encoded and decoded", () => {
    it("returns the same exercise", () => {
      expect(parse(Exercise.schema, Exercise.encode(exercise))).toEqual(
        ok(exercise),
      );
    });
  });

  describe("when encoding adaptations", () => {
    it("writes each as an object with a kind field", () => {
      expect(
        parse(
          z
            .object({ adaptations: z.array(z.object({ kind: z.string() })) })
            .transform((encoded) =>
              encoded.adaptations.map((adaptation) => adaptation.kind),
            ),
          Exercise.encode(exercise),
        ),
      ).toEqual(
        ok([
          "transpose",
          "oneHand",
          "octaveShift",
          "thinChords",
          "removeOrnaments",
          "augment",
          "topVoice",
        ]),
      );
    });

    it("writes the hand of a one hand adaptation as right or left", () => {
      expect(
        parse(
          z
            .object({
              adaptations: z
                .tuple([z.unknown(), z.object({ hand: z.string() })])
                .rest(z.unknown()),
            })
            .transform((encoded) => encoded.adaptations[1].hand),
          Exercise.encode(exercise),
        ),
      ).toEqual(ok("right"));
    });
  });

  describe("when decoding a record without adaptations or pattern ids", () => {
    it("uses empty lists", () => {
      expect(
        parse(
          Exercise.schema,
          removeFields(
            ["adaptations", "patternIds"],
            Exercise.encode(exercise),
          ),
        ),
      ).toEqual(ok({ ...exercise, adaptations: [], patternIds: [] }));
    });
  });

  describe("when decoding an unknown adaptation", () => {
    it("fails", () => {
      expect(
        parseJson(
          Exercise.schema,
          '{"id":"e","pieceId":"p","firstMeasure":0,"lastMeasure":1,"adaptations":[{"kind":"mirror"}],"level":1,"tempoBpm":60,"musicXml":"","createdAt":0}',
        ).ok,
      ).toEqual(false);
    });
  });
});

function removeFields(names: readonly string[], value: Json): Json {
  const decoded = parse(
    z.record(z.string(), z.unknown()).transform(Object.entries),
    value,
  );
  const pairs = decoded.ok ? decoded.value : [];
  return Object.fromEntries(
    pairs.filter(([name]) => !names.includes(name)),
  ) as { [key: string]: Json };
}
