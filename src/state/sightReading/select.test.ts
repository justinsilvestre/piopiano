import { range } from "#core/basics.ts";
import * as Random from "#core/random.ts";
import type { Posix } from "#core/time.ts";
import { utc } from "#core/time.ts";
import * as Fixtures from "#state/fixtures.ts";
import { handPart } from "#state/fixtures.ts";
import * as Key from "#state/score/key.ts";
import type { Candidate } from "#state/sightReading/analysis.ts";
import * as Analysis from "#state/sightReading/analysis.ts";
import type { Adaptation, Exercise } from "#state/sightReading/exercise.ts";
import type { ExerciseAttempt } from "#state/sightReading/exerciseAttempt.ts";
import * as ExerciseIndex from "#state/sightReading/exerciseIndex.ts";
import * as Level from "#state/sightReading/level.ts";
import * as PieceIndex from "#state/sightReading/pieceIndex.ts";
import type { Context, Slot } from "#state/sightReading/select.ts";
import * as Select from "#state/sightReading/select.ts";
import * as SightReading from "#state/sightReading.ts";

// FIXTURES

/** A candidate excerpt of a piece, with what selection needs to know about the piece. */
type Fixture = Readonly<{
  pieceId: string;
  composer: string;
  isBuiltIn: boolean;
  candidate: Candidate;
}>;

const basics = ["key-c-major", "time-4-4", "quarter-notes"];

/** An own source in the right hand within a fifth, four measures of 4/4 at 100 quarter notes per minute, in the major key of the given signature. */
function source(
  pieceId: string,
  composer: string,
  fifths: number,
  patternIds: readonly string[],
  [first, last]: readonly [number, number],
): Fixture {
  return {
    pieceId,
    composer,
    isBuiltIn: false,
    candidate: {
      segment: {
        firstMeasure: first,
        lastMeasure: last,
        hasPickup: false,
        rightRange: [66, 73],
        leftRange: undefined,
        longestLeap: 2,
        notesPerMeasure: 4,
        asWritten: { longestLeap: 2, notesPerMeasure: 4 },
        closure: 1,
        crossesSection: false,
        tiedIn: [],
        leadsOn: [],
      },
      patternIds,
      timeSignature: { beats: 4, beatType: 4 },
      fifths,
      key: Key.fromSignature("Major", fifths),
      maxNotesRight: 1,
      maxNotesLeft: 0,
      tempoBpm: 100,
      pitchClasses: 0xfff,
      handParts: undefined,
      rightHand: Fixtures.handFit,
      leftHand: undefined,
      busiestHalfNote: 2,
      fingerprint: 0,
      longestIrregularTuplet: 0,
      variants: Analysis.noVariants,
    },
  };
}

function plain(pieceId: string): Fixture {
  return source(pieceId, `composer of ${pieceId}`, 0, basics, [0, 3]);
}

function overlapping(pieceId: string, measures: readonly [number, number]) {
  return source(pieceId, `composer of ${pieceId}`, 0, basics, measures);
}

function with_(added: readonly string[], pieceId: string): Fixture {
  return source(
    pieceId,
    `composer of ${pieceId}`,
    0,
    [...basics, ...added],
    [0, 3],
  );
}

function builtIn(given: Fixture): Fixture {
  return { ...given, isBuiltIn: true };
}

function inMinor(given: Fixture): Fixture {
  const candidate = given.candidate;
  return {
    ...given,
    candidate: {
      ...candidate,
      key: Key.fromSignature("Minor", candidate.fifths),
    },
  };
}

/** Gives the left hand chords of three notes. */
function withLeftChords(given: Fixture): Fixture {
  return { ...given, candidate: { ...given.candidate, maxNotesLeft: 3 } };
}

/** Has both hands play within the given ranges, the right hand a tune and the left an accompanying figure, each hand's part alone having the source's patterns in a five-finger position. */
function withHands(
  right: readonly [number, number],
  left: readonly [number, number],
  given: Fixture,
): Fixture {
  const candidate = given.candidate;
  const eachHand = candidate.patternIds.filter((id) => id !== "hands-together");
  return {
    ...given,
    candidate: {
      ...candidate,
      segment: { ...candidate.segment, rightRange: right, leftRange: left },
      handParts: { right: handPart(eachHand), left: handPart(eachHand) },
      leftHand:
        candidate.rightHand === undefined
          ? undefined
          : { ...candidate.rightHand, stepwiseShare: 0 },
    },
  };
}

/** Has the left hand carry the melody and the right hand accompany it. */
function withLeftMelody(given: Fixture): Fixture {
  const candidate = given.candidate;
  return {
    ...given,
    candidate: {
      ...candidate,
      rightHand: candidate.leftHand,
      leftHand: candidate.rightHand,
    },
  };
}

const dayMillis = 24 * 60 * 60 * 1000;

const now = 100 * dayMillis + dayMillis / 2;

function daysAgo(days: number): Posix {
  return now - days * dayMillis;
}

function exerciseOf(
  id: string,
  given: Fixture,
  adaptations: readonly Adaptation[],
  days: number,
): Exercise {
  return {
    id,
    pieceId: given.pieceId,
    firstMeasure: given.candidate.segment.firstMeasure,
    lastMeasure: given.candidate.segment.lastMeasure,
    adaptations,
    level: 1,
    patternIds: given.candidate.patternIds,
    tempoBpm: 72,
    musicXml: "",
    createdAt: daysAgo(days),
  };
}

/** An old exercise from a piece that is not a source, which the attempts that set up standings refer to. */
const history = exerciseOf("old", plain("elsewhere"), [], 90);

const emptyContext = {
  sightReading: { ...SightReading.default_, level: 1 },
  index: ExerciseIndex.empty,
  pieces: new Map(),
  exercises: [history],
  attempts: [],
  now,
  zone: utc,
} satisfies Context;

/** A context whose index holds the fixtures, fitted to each level as the analysis does. */
function contextOf(fixtures: readonly Fixture[]): Context {
  return {
    ...emptyContext,
    index: ExerciseIndex.fromPieces(
      fixtures.map((fixture) =>
        PieceIndex.ofAnalysis({
          pieceId: fixture.pieceId,
          analyserVersion: Analysis.version,
          candidates: [fixture.candidate],
        }),
      ),
    ),
    pieces: new Map(
      fixtures.map((fixture) => [
        fixture.pieceId,
        {
          pieceId: fixture.pieceId,
          composer: fixture.composer,
          isBuiltIn: fixture.isBuiltIn,
        },
      ]),
    ),
  };
}

function withExercises(exercises: readonly Exercise[], context: Context) {
  return { ...context, exercises } satisfies Context;
}

function withGoal(goal: number, context: Context): Context {
  return {
    ...context,
    sightReading: { ...context.sightReading, dailyGoal: goal },
  };
}

function atLevel(level: number, context: Context): Context {
  return { ...context, sightReading: { ...context.sightReading, level } };
}

function attemptOn(
  exerciseId: string,
  days: number,
  shares: readonly (readonly [string, number])[],
): ExerciseAttempt {
  return {
    id: exerciseId + String(days),
    exerciseId,
    kind: "Daily",
    notes: 1,
    timing: 1,
    flow: 1,
    patternResults: shares.map(([patternId, share]) => ({
      patternId,
      correct: Math.round(share * 10),
      total: 10,
      signatureNotes: undefined,
    })),
    tempoBpm: 72,
    startedAt: daysAgo(days),
    durationMs: 1000,
  };
}

function asRepeat(attempt: ExerciseAttempt): ExerciseAttempt {
  return { ...attempt, kind: "Repeat" };
}

/** Attempts, long ago, that leave the first patterns read well and the second being worked on. */
function standingsOf(
  readWell: readonly string[],
  workedOn: readonly string[],
): ExerciseAttempt[] {
  return [1, 2, 3].map((days) =>
    attemptOn("old", 60 + days, [
      ...readWell.map((id) => [id, 1] as const),
      ...workedOn.map((id) => [id, 0.5] as const),
    ]),
  );
}

function withStandings(
  readWell: readonly string[],
  workedOn: readonly string[],
  context: Context,
): Context {
  return { ...context, attempts: standingsOf(readWell, workedOn) };
}

const seed = Random.initialSeed(42);

function daily(context: Context): readonly Slot[] {
  return Select.dailySet(context, seed)[0];
}

function extra(context: Context): Slot | undefined {
  return Select.extraExercise(context, seed)[0];
}

function pieceIds(slots: readonly Slot[]): string[] {
  return slots.map((slot) => slot.source.pieceId);
}

function hasConsecutive(values: readonly string[]): boolean {
  return values.some(
    (value, index) => index > 0 && value === values[index - 1],
  );
}

/** As many pieces as given, each with one segment containing the basics and the pattern. */
function piecesWith(count: number, patternId: string): Fixture[] {
  return range(1, count).map((n) => with_([patternId], `piece-${n}`));
}

/** As many pieces as given, each with one segment containing the basics in G major. */
function piecesInKeyOneSharp(count: number): Fixture[] {
  return range(1, count).map((n) =>
    source(
      `sharp-${n}`,
      "s",
      1,
      ["key-g-major", "time-4-4", "quarter-notes"],
      [0, 3],
    ),
  );
}

/** Has the right hand play from middle C up to the G above, the five-finger position of C major. */
function inKeyNotePosition(given: Fixture): Fixture {
  const candidate = given.candidate;
  return {
    ...given,
    candidate: {
      ...candidate,
      segment: { ...candidate.segment, rightRange: [60, 67] },
    },
  };
}

/** As many pieces as given, each with one segment containing the basics and eighth notes in pairs, in the five-finger position of C major. */
function piecesWithEighthPairs(count: number): Fixture[] {
  return range(1, count).map((n) =>
    inKeyNotePosition(with_(["eighth-notes"], `eighths-${n}`)),
  );
}

// TESTS

describe("SightReading.Select", () => {
  describe("fitting a source to the level", () => {
    it("keeps a source that fits intact", () => {
      expect(extra(contextOf([plain("a")]))?.adaptations).toEqual([]);
    });

    it("transposes a source in a key the level lacks by the smallest move", () => {
      expect(
        extra(
          contextOf([source("a", "x", 4, ["key-e-major", "time-4-4"], [0, 3])]),
        )?.adaptations,
      ).toEqual([
        { kind: "Transposed", semitones: 1, targetFifths: -1, mode: "Major" },
      ]);
    });

    it("swaps the key pattern for the target key's", () => {
      expect(
        extra(
          contextOf([source("a", "x", 2, ["key-d-major", "time-4-4"], [0, 3])]),
        )?.patternIds,
      ).toEqual(["key-c-major", "time-4-4"]);
    });

    it("transposes a minor source into a minor key", () => {
      expect(
        extra(
          contextOf([
            inMinor(source("a", "x", 1, ["key-e-minor", "time-4-4"], [0, 3])),
          ]),
        )?.adaptations,
      ).toEqual([
        { kind: "Transposed", semitones: -2, targetFifths: -1, mode: "Minor" },
      ]);
    });

    it("keeps one hand at Level 1 when the hands play together", () => {
      expect(
        extra(
          contextOf([
            withHands([62, 66], [48, 52], with_(["hands-together"], "a")),
          ]),
        )?.adaptations,
      ).toEqual([{ kind: "OneHand", value: "RightHand" }]);
    });

    it("keeps the left hand when it carries the melody", () => {
      expect(
        extra(
          contextOf([
            withLeftMelody(
              withHands([62, 74], [48, 55], with_(["hands-together"], "a")),
            ),
          ]),
        )?.adaptations,
      ).toEqual([{ kind: "OneHand", value: "LeftHand" }]);
    });

    it("keeps the melody hand at Level 1 when the other hand plays chords", () => {
      expect(
        extra(
          contextOf([
            withLeftChords(withHands([62, 66], [48, 52], plain("a"))),
          ]),
        )?.adaptations,
      ).toEqual([{ kind: "OneHand", value: "RightHand" }]);
    });

    it("transposes and keeps one hand when both are needed", () => {
      expect(
        extra(
          contextOf([
            withHands(
              [62, 66],
              [48, 52],
              source("a", "x", 2, ["key-d-major", "hands-together"], [0, 3]),
            ),
          ]),
        )?.adaptations,
      ).toEqual([
        { kind: "Transposed", semitones: -2, targetFifths: 0, mode: "Major" },
        { kind: "OneHand", value: "RightHand" },
      ]);
    });

    it("skips a source that nothing makes fit", () => {
      expect(extra(contextOf([with_(["sixteenth-notes"], "a")]))).toEqual(
        undefined,
      );
    });
  });

  describe("the tempo of a slot", () => {
    it("is brought into the level's band", () => {
      expect(extra(contextOf([plain("a")]))?.tempoBpm).toEqual(
        Level.tempoFor(1, 100),
      );
    });

    it("is the written tempo when the user prefers it", () => {
      const context = contextOf([plain("a")]);
      expect(
        extra({
          ...context,
          sightReading: {
            ...context.sightReading,
            tempoPreference: "AsWritten",
          },
        })?.tempoBpm,
      ).toEqual(100);
    });
  });

  describe("excluding sources", () => {
    it("leaves out a segment used in the last four weeks", () => {
      expect(
        extra(
          withExercises(
            [exerciseOf("e", plain("a"), [], 27)],
            contextOf([plain("a")]),
          ),
        ),
      ).toEqual(undefined);
    });

    it("allows a segment used more than four weeks ago", () => {
      expect(
        extra(
          withExercises(
            [exerciseOf("e", plain("a"), [], 29)],
            contextOf([plain("a")]),
          ),
        )?.source.pieceId,
      ).toEqual("a");
    });

    it("leaves out a transposition of a segment used yesterday", () => {
      const transposable = source(
        "a",
        "x",
        2,
        ["key-d-major", "time-4-4"],
        [0, 3],
      );
      expect(
        extra(
          withExercises(
            [
              exerciseOf(
                "e",
                transposable,
                [
                  {
                    kind: "Transposed",
                    semitones: 5,
                    targetFifths: 1,
                    mode: "Major",
                  },
                ],
                1,
              ),
            ],
            contextOf([transposable]),
          ),
        ),
      ).toEqual(undefined);
    });

    it("leaves out an excerpt overlapping a segment used in the last four weeks", () => {
      expect(
        extra(
          withExercises(
            [exerciseOf("e", overlapping("a", [4, 11]), [], 3)],
            contextOf([overlapping("a", [8, 11])]),
          ),
        ),
      ).toEqual(undefined);
    });

    it("allows an excerpt next to a segment used in the last four weeks", () => {
      expect(
        extra(
          withExercises(
            [exerciseOf("e", overlapping("a", [4, 11]), [], 3)],
            contextOf([overlapping("a", [12, 15])]),
          ),
        )?.source.pieceId,
      ).toEqual("a");
    });

    it("allows an overlapping excerpt of another piece", () => {
      expect(
        extra(
          withExercises(
            [exerciseOf("e", overlapping("a", [4, 11]), [], 3)],
            contextOf([overlapping("b", [8, 11])]),
          ),
        )?.source.pieceId,
      ).toEqual("b");
    });

    it("leaves out built-in sources when the user limits sources to their own pieces", () => {
      const context = contextOf([builtIn(plain("a"))]);
      expect(
        extra({
          ...context,
          sightReading: { ...context.sightReading, sources: "OwnPieces" },
        }),
      ).toEqual(undefined);
    });
  });

  describe("dailySet", () => {
    const readWell = basics;
    const roleSources = [
      plain("warm"),
      with_(["dotted-half-notes"], "b"),
      with_(["dotted-half-notes"], "c"),
      with_(["dotted-half-notes"], "d"),
      ...[0, 4, 8, 12, 16].map((first) =>
        source(
          "stretch",
          "s",
          1,
          ["key-g-major", "time-4-4", "quarter-notes"],
          [first, first + 3],
        ),
      ),
    ];

    it("gives five slots a warm-up, two focuses, a mixed slot, and a stretch", () => {
      expect(
        daily(
          withStandings(
            readWell,
            ["dotted-half-notes"],
            contextOf(roleSources),
          ),
        ).map((slot) => slot.role),
      ).toEqual([
        { kind: "WarmUp" },
        { kind: "Focus", value: "dotted-half-notes" },
        { kind: "Focus", value: "dotted-half-notes" },
        { kind: "Mixed" },
        { kind: "Stretch", value: "key-g-major" },
      ]);
    });

    it("gives three slots a warm-up, a focus, and a stretch", () => {
      expect(
        daily(
          withGoal(
            3,
            withStandings(
              readWell,
              ["dotted-half-notes"],
              contextOf(roleSources),
            ),
          ),
        ).map((slot) => slot.role),
      ).toEqual([
        { kind: "WarmUp" },
        { kind: "Focus", value: "dotted-half-notes" },
        { kind: "Stretch", value: "key-g-major" },
      ]);
    });

    it("gives eight slots four mixed slots", () => {
      const context = contextOf([
        ...roleSources,
        ...["e", "f", "g"].map((id) => with_(["dotted-half-notes"], id)),
      ]);
      expect(
        daily(
          withGoal(8, withStandings(readWell, ["dotted-half-notes"], context)),
        ).map((slot) => slot.role),
      ).toEqual([
        { kind: "WarmUp" },
        { kind: "Focus", value: "dotted-half-notes" },
        { kind: "Focus", value: "dotted-half-notes" },
        { kind: "Mixed" },
        { kind: "Mixed" },
        { kind: "Mixed" },
        { kind: "Mixed" },
        { kind: "Stretch", value: "key-g-major" },
      ]);
    });

    it("warms up at the bounds of the level below", () => {
      const context = contextOf([
        with_(["whole-notes"], "level-two"),
        plain("level-one"),
      ]);
      expect(
        daily(
          withGoal(
            3,
            atLevel(2, withStandings([...basics, "whole-notes"], [], context)),
          ),
        )[0]?.level,
      ).toEqual(1);
    });

    it("focuses on each of two patterns being worked on", () => {
      const context = contextOf([
        plain("warm"),
        with_(["dotted-half-notes"], "b"),
        with_(["half-rests"], "c"),
        plain("d"),
        plain("e"),
      ]);
      expect(
        daily(
          withStandings(readWell, ["dotted-half-notes", "half-rests"], context),
        )
          .slice(0, 3)
          .map((slot) => slot.role),
      ).toEqual([
        { kind: "WarmUp" },
        { kind: "Focus", value: "dotted-half-notes" },
        { kind: "Focus", value: "half-rests" },
      ]);
    });

    it("takes the second focus on the same pattern from another piece", () => {
      const context = contextOf([
        plain("warm"),
        source("p", "x", 0, [...basics, "dotted-half-notes"], [0, 3]),
        source("p", "x", 0, [...basics, "dotted-half-notes"], [8, 11]),
        with_(["dotted-half-notes"], "q"),
      ]);
      expect(
        hasConsecutive(
          pieceIds(
            daily(
              withStandings(readWell, ["dotted-half-notes"], context),
            ).filter(
              (slot) =>
                slot.role.kind === "Focus" &&
                slot.role.value === "dotted-half-notes",
            ),
          ),
        ),
      ).toEqual(false);
    });

    it("fills a part it cannot fill with a mixed slot", () => {
      expect(
        daily(
          contextOf(
            ["a", "b", "c", "d", "e"].map((id) =>
              with_(["half-rests", "quarter-rests"], id),
            ),
          ),
        ).map((slot) => slot.role),
      ).toEqual(Array.from({ length: 5 }, () => ({ kind: "Mixed" })));
    });

    it("is shorter rather than repeating a segment", () => {
      expect(daily(contextOf([plain("a"), plain("b")])).length).toEqual(2);
    });

    it("takes only one of two overlapping excerpts of a piece", () => {
      expect(
        pieceIds(
          daily(
            contextOf([
              overlapping("a", [4, 11]),
              plain("b"),
              overlapping("a", [8, 11]),
            ]),
          ),
        ).filter((id) => id === "a").length,
      ).toBeLessThanOrEqual(1);
    });

    it("previews the next level when nothing is left to introduce", () => {
      const context = contextOf([
        ...["a", "b", "c", "d"].map(plain),
        with_(["whole-notes"], "next"),
      ]);
      expect(
        daily(withStandings(Level.patternIds(1), [], context)).at(-1)?.role,
      ).toEqual({ kind: "Stretch", value: "whole-notes" });
    });

    it("leaves out the stretch when nothing is left to introduce and nothing fits the next level", () => {
      const context = contextOf(["a", "b", "c", "d", "e", "f"].map(plain));
      expect(
        daily(
          atLevel(
            3,
            withStandings(
              [1, 2, 3].flatMap((level) => Level.patternIds(level)),
              [],
              context,
            ),
          ),
        ).length,
      ).toEqual(4);
    });
  });

  describe("the stretch of dailySet", () => {
    const stretchRole = (context: Context) => daily(context).at(-1)?.role;

    it("introduces the pattern with the most excerpts that would be stretches", () => {
      expect(
        stretchRole(
          withStandings(
            basics,
            [],
            contextOf([
              ...piecesInKeyOneSharp(5),
              ...piecesWith(6, "quarter-rests"),
            ]),
          ),
        ),
      ).toEqual({ kind: "Stretch", value: "quarter-rests" });
    });

    it("introduces patterns in catalog order when they have as many stretches", () => {
      expect(
        stretchRole(
          withStandings(
            basics,
            [],
            contextOf([
              ...piecesInKeyOneSharp(5),
              ...piecesWith(5, "quarter-rests"),
            ]),
          ),
        ),
      ).toEqual({ kind: "Stretch", value: "key-g-major" });
    });

    it("counts only excerpts whose other patterns are read well", () => {
      expect(
        stretchRole(
          withStandings(
            basics,
            [],
            contextOf([
              ...piecesInKeyOneSharp(5),
              ...range(1, 6).map((n) =>
                with_(["quarter-rests", "half-rests"], String(n)),
              ),
            ]),
          ),
        ),
      ).toEqual({ kind: "Stretch", value: "key-g-major" });
    });

    it("may hold the Initial level's basics while they are being worked on", () => {
      expect(
        stretchRole(
          atLevel(
            0,
            withStandings(
              [],
              ["quarter-notes"],
              contextOf(piecesWithEighthPairs(5)),
            ),
          ),
        ),
      ).toEqual({ kind: "Stretch", value: "eighth-notes" });
    });

    it("warms up on the Initial level's basics from the start", () => {
      expect(
        daily(
          atLevel(
            0,
            contextOf([
              ...["a", "b", "c", "d"].map((id) => inKeyNotePosition(plain(id))),
              ...piecesWithEighthPairs(5),
            ]),
          ),
        )[0]?.role,
      ).toEqual({ kind: "WarmUp" });
    });

    it("takes the Initial level's basics as met from the start", () => {
      expect(
        stretchRole(
          atLevel(
            0,
            contextOf([
              ...["a", "b", "c", "d"].map((id) => inKeyNotePosition(plain(id))),
              ...piecesWithEighthPairs(5),
            ]),
          ),
        ),
      ).toEqual({ kind: "Stretch", value: "eighth-notes" });
    });
  });

  describe("dailySet varies its sources", () => {
    it("never takes two slots in a row from one piece", () => {
      expect(
        hasConsecutive(
          pieceIds(
            daily(
              contextOf([
                source("p", "x", 0, basics, [0, 3]),
                source("p", "x", 0, basics, [4, 7]),
                source("p", "x", 0, basics, [8, 11]),
                plain("q"),
                plain("r"),
              ]),
            ),
          ),
        ),
      ).toEqual(false);
    });

    it("prefers a composer other than the previous slot's", () => {
      expect(
        hasConsecutive(
          daily(
            withGoal(
              4,
              contextOf([
                source("a", "Bach", 0, basics, [0, 3]),
                source("b", "Bach", 0, basics, [0, 3]),
                source("c", "Mozart", 0, basics, [0, 3]),
                source("d", "Mozart", 0, basics, [0, 3]),
              ]),
            ),
          ).map((slot) => slot.source.composer),
        ),
      ).toEqual(false);
    });

    it("takes at least two slots from the user's own pieces", () => {
      expect(
        daily(
          contextOf([
            ...["a", "b", "c", "d", "e"].map(plain),
            ...["f", "g", "h", "i", "j"].map((id) => builtIn(plain(id))),
          ]),
        ).filter((slot) => !slot.source.isBuiltIn).length,
      ).toBeGreaterThanOrEqual(2);
    });

    it("gives the same set for the same seed", () => {
      const context = contextOf(
        ["a", "b", "c", "d", "e", "f", "g", "h"].map(plain),
      );
      expect(Select.dailySet(context, Random.initialSeed(7))).toEqual(
        Select.dailySet(context, Random.initialSeed(7)),
      );
    });
  });

  describe("levelCheck", () => {
    const check = (context: Context) => Select.levelCheck(context, seed)[0];

    it("gives three check slots", () => {
      expect(
        check(contextOf(["a", "b", "c", "d"].map(plain))).map(
          (slot) => slot.role,
        ),
      ).toEqual([{ kind: "Check" }, { kind: "Check" }, { kind: "Check" }]);
    });

    it("fits the slots to the level's own bounds", () => {
      expect(
        check(
          atLevel(
            2,
            contextOf(["a", "b", "c"].map((id) => with_(["whole-notes"], id))),
          ),
        ).map((slot) => slot.level),
      ).toEqual([2, 2, 2]);
    });

    it("leaves out every segment the user has seen", () => {
      expect(
        pieceIds(
          check(
            withExercises(
              [exerciseOf("e", plain("a"), [], 200)],
              contextOf(["a", "b", "c", "d"].map(plain)),
            ),
          ),
        ).includes("a"),
      ).toEqual(false);
    });

    it("prefers segments with a pattern not met in the last week", () => {
      const context = contextOf([
        ...["a", "b", "c"].map(plain),
        ...["d", "e", "f"].map((id) => with_(["eighth-notes"], id)),
      ]);
      expect(
        check({
          ...context,
          attempts: [
            attemptOn(
              "old",
              3,
              basics.map((id) => [id, 1] as const),
            ),
          ],
        }).every((slot) => slot.patternIds.includes("eighth-notes")),
      ).toEqual(true);
    });

    it("takes the slots from different pieces", () => {
      expect(
        pieceIds(
          check(
            contextOf([
              source("p", "x", 0, basics, [0, 3]),
              source("p", "x", 0, basics, [4, 7]),
              source("p", "x", 0, basics, [8, 11]),
              plain("q"),
              plain("r"),
            ]),
          ),
        ).sort(),
      ).toEqual(["p", "q", "r"]);
    });
  });

  describe("single exercises", () => {
    it("forPattern takes a source containing the pattern", () => {
      expect(
        Select.forPattern(
          "eighth-notes",
          contextOf([plain("a"), with_(["eighth-notes"], "b"), plain("c")]),
          seed,
        )[0]?.source.pieceId,
      ).toEqual("b");
    });

    it("forPattern prefers a piece not used today", () => {
      expect(
        Select.forPattern(
          "eighth-notes",
          withExercises(
            [exerciseOf("e", source("p", "x", 0, basics, [4, 7]), [], 0)],
            contextOf([
              source("p", "x", 0, [...basics, "eighth-notes"], [0, 3]),
              with_(["eighth-notes"], "q"),
            ]),
          ),
          seed,
        )[0]?.source.pieceId,
      ).toEqual("q");
    });

    it("extraExercise gives a mixed slot", () => {
      expect(extra(contextOf([plain("a")]))?.role).toEqual({ kind: "Mixed" });
    });
  });

  describe("patternsInReach", () => {
    it("includes a pattern of the level that five segments contain", () => {
      expect(
        Select.patternsInReach(contextOf(piecesWith(5, "quarter-rests"))),
      ).toContain("quarter-rests");
    });

    it("leaves out a pattern of the level that fewer than five segments contain", () => {
      expect(
        Select.patternsInReach(contextOf(piecesWith(4, "quarter-rests"))),
      ).not.toContain("quarter-rests");
    });

    it("leaves out a pattern no segment contains", () => {
      expect(
        Select.patternsInReach(contextOf(piecesWith(5, "quarter-rests"))),
      ).not.toContain("half-rests");
    });
  });

  it("rolePatternId names the pattern a stretch is chosen for", () => {
    expect(Select.rolePatternId({ kind: "Stretch", value: "ties" })).toEqual(
      "ties",
    );
  });

  it("remainingToday counts down the daily goal by today's counted attempts", () => {
    expect(
      Select.remainingToday({
        ...emptyContext,
        attempts: [
          attemptOn("old", 0, []),
          attemptOn("old", 0, []),
          asRepeat(attemptOn("old", 0, [])),
          attemptOn("old", 1, []),
        ],
      }),
    ).toEqual(3);
  });
});
