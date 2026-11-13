import * as D from "#core/decode.ts";
import type { Json } from "#core/json.ts";
import { ok } from "#core/result.ts";
import * as Exercise from "#state/sightReading/exercise.ts";

const exercise = {
  id: "e",
  pieceId: "p",
  firstMeasure: 2,
  lastMeasure: 5,
  adaptations: [
    { kind: "Transposed", semitones: -2, targetFifths: -1 },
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
      expect(
        D.decodeValue(Exercise.decoder, Exercise.encode(exercise)),
      ).toEqual(ok(exercise));
    });
  });

  describe("when encoding adaptations", () => {
    it("writes each as an object with a kind field", () => {
      expect(
        D.decodeValue(
          D.field("adaptations", D.list(D.field("kind", D.string))),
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
        D.decodeValue(
          D.field("adaptations", D.index(1, D.field("hand", D.string))),
          Exercise.encode(exercise),
        ),
      ).toEqual(ok("right"));
    });
  });

  describe("when decoding a record without adaptations or pattern ids", () => {
    it("uses empty lists", () => {
      expect(
        D.decodeValue(
          Exercise.decoder,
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
        D.decodeString(
          Exercise.decoder,
          '{"id":"e","pieceId":"p","firstMeasure":0,"lastMeasure":1,"adaptations":[{"kind":"mirror"}],"level":1,"tempoBpm":60,"musicXml":"","createdAt":0}',
        ).ok,
      ).toEqual(false);
    });
  });
});

function removeFields(names: readonly string[], value: Json): Json {
  const decoded = D.decodeValue(D.keyValuePairs(D.value), value);
  const pairs = decoded.ok ? decoded.value : [];
  return Object.fromEntries(
    pairs.filter(([name]) => !names.includes(name)),
  ) as { [key: string]: Json };
}
