import { allDifferent, member } from "#core/list.ts";
import { inTime, step, valued } from "#state/fixtures.ts";
import * as PartFixtures from "#state/partFixtures.ts";
import type { Letter } from "#state/score/key.ts";
import * as Key from "#state/score/key.ts";
import type { Mode } from "#state/score/keySignature.ts";
import type { Note, Step } from "#state/score/step.ts";
import * as Level from "#state/sightReading/level.ts";
import * as Pattern from "#state/sightReading/pattern.ts";

describe("SightReading.Pattern", () => {
  describe("catalog", () => {
    it("gives every pattern its own id", () => {
      expect(allDifferent(Pattern.catalog.map((pattern) => pattern.id))).toBe(
        true,
      );
    });

    it("holds every agreed id at its level", () => {
      expect(
        expectedLevels.filter(
          ([id, level]) => Pattern.byId(id)?.level !== level,
        ),
      ).toEqual([]);
    });

    it("names patterns in ABRSM's wording", () => {
      expect(
        expectedNames.filter(([id, name]) => Pattern.byId(id)?.name !== name),
      ).toEqual([]);
    });

    it("marks as the app's own judgment only the patterns it orders itself", () => {
      expect(
        Pattern.catalog
          .filter((pattern) => pattern.ownJudgment)
          .map((pattern) => pattern.id),
      ).toEqual([
        "leaps-beyond-a-fifth",
        "leger-lines",
        "double-notes",
        "thirty-second-notes",
      ]);
    });

    it("holds nothing beyond the agreed ids", () => {
      expect(Pattern.catalog.length).toEqual(expectedLevels.length);
    });
  });

  describe("keyPatternId", () => {
    it("names the pattern for G minor", () => {
      expect(Pattern.keyPatternId([-2, "Minor"])).toEqual("key-g-minor");
    });

    it("names the pattern for F-sharp minor", () => {
      expect(Pattern.keyPatternId([3, "Minor"])).toEqual("key-f-sharp-minor");
    });

    it("names no pattern for a key no level allows", () => {
      expect(Pattern.keyPatternId([5, "Minor"])).toBeUndefined();
    });

    it("names a pattern for every key a level allows", () => {
      expect(
        Level.all
          .flatMap((level) => Level.newKeys(level))
          .filter((key) => Pattern.keyPatternId(key) === undefined),
      ).toEqual([]);
    });
  });

  describe("key patterns", () => {
    it("are named as their keys", () => {
      expect(Pattern.byId("key-b-flat-major")?.name).toEqual("B♭ major");
    });

    it("are each introduced at the first level whose bounds allow their key", () => {
      expect(
        keyPatterns
          .filter(
            ([pattern, key]) =>
              Level.all.find((level) =>
                member(key, Level.bounds(level).keys),
              ) !== pattern.level,
          )
          .map(([pattern]) => pattern.id),
      ).toEqual([]);
    });
  });

  describe("forLevel", () => {
    it("lists the patterns a level introduces in catalog order", () => {
      expect(Pattern.forLevel(2).map((pattern) => pattern.id)).toEqual([
        "key-d-major",
        "key-e-minor",
        "key-g-minor",
        "whole-notes",
        "dotted-quarter-eighth",
        "ties",
        "hands-together",
      ]);
    });
  });

  describe("omittedAt", () => {
    it("lists the patterns a level leaves out of practice", () => {
      expect(Pattern.omittedAt(6).map(([pattern]) => pattern.id)).toEqual([
        "time-5-8",
        "time-5-4",
      ]);
    });

    it("lists whole-measure rests and staccato as the Initial level's patterns left out of practice", () => {
      expect(Pattern.omittedAt(0).map(([pattern]) => pattern.id)).toEqual([
        "whole-measure-rests",
        "staccato",
      ]);
    });

    it("lists accents as Level 1's pattern left out of practice", () => {
      expect(Pattern.omittedAt(1).map(([pattern]) => pattern.id)).toEqual([
        "accents",
      ]);
    });

    it("lists fermata and tenuto as Level 4's patterns left out of practice", () => {
      expect(Pattern.omittedAt(4).map(([pattern]) => pattern.id)).toEqual([
        "fermata",
        "tenuto",
      ]);
    });

    it("lists tempo changes among Level 7's patterns left out of practice", () => {
      expect(Pattern.omittedAt(7).map(([pattern]) => pattern.id)).toEqual([
        "tempo-changes",
        "time-7-8",
        "time-7-4",
      ]);
    });
  });

  describe("byId", () => {
    it("finds a pattern with its kind", () => {
      expect(Pattern.byId("two-note-chords")?.kind).toEqual("Chords");
    });

    it("finds nothing for an unknown id", () => {
      expect(Pattern.byId("kazoo-solo")).toBeUndefined();
    });
  });

  describe("covers", () => {
    it("covers every struck note of a tune with the key pattern of its key", () => {
      expect(Pattern.covers("key-g-minor", gMinorTune).length).toEqual(8);
    });

    it("covers every struck note of the G-minor piece that the pattern finders are compared on", () => {
      expect(
        Pattern.covers("key-g-minor", PartFixtures.inGMinor).length,
      ).toEqual(16);
    });

    it("covers every struck note of a tune in G major", () => {
      expect(Pattern.covers("key-g-major", gMajorScale).length).toEqual(8);
    });

    it("covers nothing of a tune in G major without an F sharp", () => {
      expect(Pattern.covers("key-g-major", gMajorWithoutFSharp)).toEqual([]);
    });

    it("covers every struck note of a tune in C major", () => {
      expect(Pattern.covers("key-c-major", cMajorScale).length).toEqual(8);
    });

    it("covers nothing of a tune with the key pattern of the other key of its key signature", () => {
      expect(Pattern.covers("key-b-flat-major", gMinorTune)).toEqual([]);
    });

    it("covers nothing for a pattern that is not detected yet", () => {
      expect(Pattern.covers("syncopation", dottedTune)).toEqual([]);
    });
  });

  describe("present", () => {
    it("names the patterns of a dotted-quarter tune in 3/4, too short for its key to be found", () => {
      expect(Pattern.present(dottedTune)).toEqual([
        "quarter-notes",
        "eighth-notes",
        "time-3-4",
        "dotted-quarter-eighth",
      ]);
    });

    describe("for a tune in G major", () => {
      it("names G major when the tune strikes an F sharp", () => {
        expect(Pattern.present(gMajorScale)).toContain("key-g-major");
      });

      it("leaves out G major when the tune strikes no F sharp", () => {
        expect(Pattern.present(gMajorWithoutFSharp)).not.toContain(
          "key-g-major",
        );
      });
    });

    it("names C major for a tune in C major", () => {
      expect(Pattern.present(cMajorScale)).toContain("key-c-major");
    });

    it("names D minor for a tune from D up to A, which strikes no B flat", () => {
      expect(Pattern.present(dMinorFiveFingers)).toContain("key-d-minor");
    });
  });

  describe("signatureNotes", () => {
    it("gives the F sharps of a tune in G major", () => {
      expect(Pattern.signatureNotes("key-g-major", gMajorScale)).toEqual([
        { stepIndex: 6, midi: 78 },
      ]);
    });

    it("gives nothing for a tune in C major", () => {
      expect(Pattern.signatureNotes("key-c-major", cMajorScale)).toEqual([]);
    });

    it("gives nothing for D minor, which the Initial level introduces", () => {
      expect(Pattern.signatureNotes("key-d-minor", dMinorWithBFlat)).toEqual(
        [],
      );
    });
  });

  describe("presentWithin", () => {
    describe("for one hand whose key has the signature of the excerpt", () => {
      it("gives the key pattern of the hand's own mode", () => {
        expect(
          keyPatternsIn(
            Key.fromSignature("Major", -2),
            rightHandOf(PartFixtures.inGMinor),
          ),
        ).toEqual(["key-g-minor"]);
      });
    });

    describe("for one hand whose key has another signature than the excerpt's", () => {
      it("gives the key pattern of the excerpt's key", () => {
        expect(
          keyPatternsIn(
            Key.fromSignature("Major", 0),
            withSignature(0, rightHandOf(PartFixtures.inGMinor)),
          ),
        ).toEqual(["key-c-major"]);
      });
    });
  });
});

/** G, A, and B in the right hand: a dotted quarter, an eighth, and a quarter, filling one measure of 3/4 in G major. */
const dottedTune: readonly Step[] = [
  step(0, 0, [valued("Quarter", 1, "RightHand", 67)]),
  step(1, 0.375, [valued("Eighth", 0, "RightHand", 69)]),
  step(2, 0.5, [valued("Quarter", 0, "RightHand", 71)]),
].map((given) => inG(inTime(3, 4, given)));

/** Two measures of 4/4 in G minor, written with two flats: a tune in the right hand over G and D in the left. */
const gMinorTune: readonly Step[] = [
  step(0, 0, [
    valued("Half", 0, "RightHand", 67),
    valued("Whole", 0, "LeftHand", 43),
  ]),
  step(1, 0.5, [flat(valued("Quarter", 0, "RightHand", 70))]),
  step(2, 0.75, [valued("Quarter", 0, "RightHand", 74)]),
  step(3, 1, [
    valued("Quarter", 0, "RightHand", 66),
    valued("Whole", 0, "LeftHand", 50),
  ]),
  step(4, 1.25, [valued("Quarter", 0, "RightHand", 67)]),
  step(5, 1.5, [valued("Half", 0, "RightHand", 62)]),
].map((given) => ({
  ...given,
  keySignature: { fifths: -2, mode: undefined },
}));

/** The scale of G major, rising in quarter notes from G to G in the right hand, written with one sharp. */
const gMajorScale: readonly Step[] = [67, 69, 71, 72, 74, 76, 78, 79].map(
  (midi, index) =>
    inG(step(index, index * 0.25, [valued("Quarter", 0, "RightHand", midi)])),
);

/** G, B, D, and G again, up and down in quarter notes in the right hand, written with one sharp. */
const gMajorWithoutFSharp: readonly Step[] = [
  67, 71, 74, 79, 74, 71, 72, 69, 67,
].map((midi, index) =>
  inG(step(index, index * 0.25, [valued("Quarter", 0, "RightHand", midi)])),
);

/** D, E, F, G, and A, up and back down in quarter notes in the right hand, written with one flat. */
const dMinorFiveFingers: readonly Step[] = [
  62, 64, 65, 67, 69, 67, 65, 64, 62,
].map((midi, index) =>
  withOneFlat(
    step(index, index * 0.25, [valued("Quarter", 0, "RightHand", midi)]),
  ),
);

/** The scale of D minor, rising in quarter notes from D to D in the right hand, written with one flat. */
const dMinorWithBFlat: readonly Step[] = [62, 64, 65, 67, 69, 70, 72, 74].map(
  (midi, index) => {
    const struck = valued("Quarter", 0, "RightHand", midi);
    return withOneFlat(
      step(index, index * 0.25, [midi === 70 ? flat(struck) : struck]),
    );
  },
);

function withOneFlat(given: Step): Step {
  return { ...given, keySignature: { fifths: -1, mode: undefined } };
}

/** The scale of C major, rising in quarter notes from C to C in the right hand. */
const cMajorScale: readonly Step[] = [60, 62, 64, 65, 67, 69, 71, 72].map(
  (midi, index) =>
    step(index, index * 0.25, [valued("Quarter", 0, "RightHand", midi)]),
);

/** The note spelled as the flat of the letter above, as B flat rather than A sharp. */
function flat(given: Note): Note {
  const letters = "CDEFGABC";
  const letter = letters[letters.indexOf(given.spelling.letter) + 1] as Letter;
  return { ...given, spelling: { letter, alter: -1 } };
}

function inG(given: Step): Step {
  return { ...given, keySignature: { fifths: 1, mode: undefined } };
}

const keyPatterns = Pattern.catalog.flatMap((pattern) => {
  const key = Pattern.keyOfPattern(pattern.id);
  return key === undefined ? [] : [[pattern, key] as const];
}) satisfies readonly (readonly [Pattern.Pattern, readonly [number, Mode]])[];

const idsAtLevel = (level: number, ids: readonly string[]) =>
  ids.map((id) => [id, level] as const);

const expectedLevels = [
  ...idsAtLevel(0, [
    "key-c-major",
    "key-d-minor",
    "time-4-4",
    "time-2-4",
    "half-notes",
    "quarter-notes",
    "eighth-notes",
    "whole-measure-rests",
    "staccato",
  ]),
  ...idsAtLevel(1, [
    "key-g-major",
    "key-f-major",
    "key-a-minor",
    "time-3-4",
    "dotted-half-notes",
    "eighth-note-runs",
    "half-rests",
    "quarter-rests",
    "accidentals",
    "accents",
  ]),
  ...idsAtLevel(2, [
    "key-d-major",
    "key-e-minor",
    "key-g-minor",
    "whole-notes",
    "dotted-quarter-eighth",
    "ties",
    "hands-together",
  ]),
  ...idsAtLevel(3, [
    "key-a-major",
    "key-b-flat-major",
    "key-e-flat-major",
    "key-b-minor",
    "time-3-8",
    "dotted-eighth-sixteenth",
    "sixteenth-notes",
    "eighth-rests",
    "two-note-chords",
    "outside-five-finger-position",
    "leaps-beyond-a-fifth",
    "leger-lines",
  ]),
  ...idsAtLevel(4, [
    "pickup",
    "chromatic-notes",
    "fermata",
    "tenuto",
    "time-6-8",
  ]),
  ...idsAtLevel(5, [
    "key-e-major",
    "key-a-flat-major",
    "key-f-sharp-minor",
    "key-c-minor",
    "four-part-chords",
    "syncopation",
  ]),
  ...idsAtLevel(6, [
    "key-c-sharp-minor",
    "key-f-minor",
    "triplets",
    "clef-changes",
    "time-9-8",
    "time-5-8",
    "time-5-4",
  ]),
  ...idsAtLevel(7, [
    "tempo-changes",
    "octave-sign",
    "time-7-8",
    "time-7-4",
    "double-notes",
  ]),
  ...idsAtLevel(8, [
    "three-part-chords",
    "spread-chords",
    "ornaments",
    "key-b-major",
    "key-d-flat-major",
    "time-12-8",
    "thirty-second-notes",
  ]),
];

const expectedNames = [
  ["eighth-notes", "Eighth notes in pairs"],
  ["accidentals", "Accidentals in minor keys"],
  ["leaps-beyond-a-fifth", "Leaps beyond a fifth"],
  ["dotted-quarter-eighth", "Dotted quarter and eighth"],
  ["dotted-eighth-sixteenth", "Dotted eighth and sixteenth"],
  ["outside-five-finger-position", "Leaving five-finger position"],
  ["four-part-chords", "Four-note chords between the hands"],
  ["octave-sign", "Octave signs"],
  ["double-notes", "Runs of thirds or sixths"],
] satisfies readonly (readonly [string, string])[];

function keyPatternsIn(
  excerptKey: Key.Key,
  steps: readonly Step[],
): readonly string[] {
  return Pattern.presentWithin(excerptKey, steps).filter((id) =>
    id.startsWith("key-"),
  );
}

function rightHandOf(steps: readonly Step[]): readonly Step[] {
  return steps.map((each) => ({
    ...each,
    notes: each.notes.filter((note) => note.hand === "RightHand"),
  }));
}

function withSignature(
  fifths: number,
  steps: readonly Step[],
): readonly Step[] {
  return steps.map((each) => ({
    ...each,
    keySignature: { fifths, mode: undefined },
  }));
}
