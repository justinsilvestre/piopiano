import type { z } from "zod";
import type { Json } from "#core/json.ts";
import { ok, type Result } from "#core/result.ts";
import { parse } from "#core/schema.ts";
import {
  type Bar,
  chords,
  measuresOf,
  stepsOf,
  withFifths,
  withTime,
} from "#state/measureFixtures.ts";
import type { Hand } from "#state/score/hand.ts";
import * as Key from "#state/score/key.ts";
import * as KeyFinding from "#state/score/keyFinding.ts";
import type { Step } from "#state/score/step.ts";
import * as Analysis from "#state/sightReading/analysis.ts";
import * as Pattern from "#state/sightReading/pattern.ts";
import * as Segment from "#state/sightReading/segment.ts";

describe("SightReading.Analysis", () => {
  analyseTests();
  turnTests();
  measurementTests();
  fitTests();
  currentTests();
  codecTests();
});

function repeat<T>(count: number, item: T): T[] {
  return Array.from({ length: count }, () => item);
}

function analyseTests() {
  describe("analyse", () => {
    it("finds the patterns of the candidate's music", () => {
      expect(
        analysed(fourMeasures).candidates.map((each) => each.patternIds),
      ).toEqual([Pattern.present(stepsOf(fourMeasures))]);
    });

    it("finds the patterns of each hand's part alone for a short candidate both hands play", () => {
      expect(
        analysed(fourMeasures).candidates.map((each) => [
          each.handParts?.right.patternIds,
          each.handParts?.left.patternIds,
        ]),
      ).toEqual([
        [
          Pattern.presentWithin(
            KeyFinding.ofSteps(stepsOf(fourMeasures)),
            inHand("RightHand", stepsOf(fourMeasures)),
          ),
          Pattern.presentWithin(
            KeyFinding.ofSteps(stepsOf(fourMeasures)),
            inHand("LeftHand", stepsOf(fourMeasures)),
          ),
        ],
      ]);
    });

    it("measures a candidate in 2/4 again with its note values doubled", () => {
      expect(
        analysed(
          repeat(
            4,
            withTime(
              2,
              4,
              chords([
                [[0, 1], [64], [48]],
                [[1, 1], [65], [48]],
              ]),
            ),
          ),
        ).candidates.map((each) =>
          Analysis.variantFor(
            [{ kind: "Augmented" }],
            each,
          )?.patternIds.includes("half-notes"),
        ),
      ).toEqual([true]);
    });

    it("measures no augmentation of a candidate in 4/4", () => {
      expect(
        analysed(fourMeasures).candidates.map((each) =>
          Analysis.variantFor([{ kind: "Augmented" }], each),
        ),
      ).toEqual([undefined]);
    });

    it("measures the right hand's top line of a candidate with chords in it", () => {
      expect(
        analysed(repeat(4, chords([[[0, 4], [60, 64], [48]]]))).candidates.map(
          (each) =>
            Analysis.variantFor([{ kind: "TopVoiceOnly" }], each)
              ?.maxNotesRight,
        ),
      ).toEqual([1]);
    });

    it("measures a candidate with chords of three notes again with its chords thinned", () => {
      expect(
        analysed(leftHandTriads).candidates.map(
          (each) =>
            Analysis.variantFor([{ kind: "ThinnedChords" }], each)
              ?.maxNotesLeft,
        ),
      ).toEqual([2]);
    });

    it("measures a candidate high above the treble staff again with its right hand an octave lower", () => {
      expect(
        analysed(repeat(4, chords([[[0, 4], [88], [48]]]))).candidates.map(
          (each) =>
            Analysis.variantFor(
              [{ kind: "OctaveShift", hand: "RightHand", octaves: -1 }],
              each,
            )?.rightRange,
        ),
      ).toEqual([[76, 76]]);
    });

    it("measures the top line of a candidate with its left hand's chords thinned", () => {
      expect(
        analysed(leftHandTriads).candidates.map((each) => {
          const variant = Analysis.variantFor(
            [{ kind: "TopVoiceOnly" }, { kind: "ThinnedChords" }],
            each,
          );
          return variant && [variant.maxNotesRight, variant.maxNotesLeft];
        }),
      ).toEqual([[1, 2]]);
    });

    it("records the piece id", () => {
      expect(analysed(fourMeasures).pieceId).toBe("piece-1");
    });

    it("records the current analyser version", () => {
      expect(analysed(fourMeasures).analyserVersion).toBe(Analysis.version);
    });
  });
}

function turnTests() {
  describe("begin and continue, for a long piece", () => {
    it("take more than one turn", () => {
      expect(inTurns(longPiece)[0]).toBeGreaterThan(1);
    });

    it("end with the same analysis as analyse", () => {
      expect(inTurns(longPiece)[1]).toEqual(analysed(longPiece));
    });
  });
}

/** Analyses a piece a turn at a time, counting the turns. */
function inTurns(bars: readonly Bar[]): readonly [number, Analysis.Analysis] {
  return continueCounting(
    1,
    Analysis.begin("piece-1", measuresOf(bars), stepsOf(bars)),
  );
}

function continueCounting(
  given: number,
  start: Analysis.Analysing,
): readonly [number, Analysis.Analysis] {
  let turns = given;
  let analysing = start;
  for (;;) {
    const progress = Analysis.continue_(analysing);
    if (progress.kind === "Finished")
      return [turns, Analysis.finished(progress)];
    turns++;
    analysing = Analysis.unfinished(progress);
  }
}

const longPiece: Bar[] = repeat(128, running());

function measurementTests() {
  describe("analyse measures each candidate", () => {
    it("taking the time signature at its first step", () => {
      expect(
        firstCandidate(repeat(4, withTime(3, 4, waltz())))?.timeSignature,
      ).toEqual({ beats: 3, beatType: 4 });
    });

    it("taking the key signature at its first step", () => {
      expect(
        firstCandidate(fourMeasures.map((each) => withFifths(1, each)))?.fifths,
      ).toBe(1);
    });

    it("working out the key from its notes", () => {
      expect(firstCandidate(fourMeasures)?.key).toEqual(
        KeyFinding.ofSteps(stepsOf(fourMeasures)),
      );
    });

    it("counting the most notes the right hand strikes together", () => {
      expect(firstCandidate(repeat(4, thirds()))?.maxNotesRight).toBe(2);
    });

    it("counting the most notes the left hand strikes together", () => {
      expect(firstCandidate(repeat(4, thirds()))?.maxNotesLeft).toBe(1);
    });

    it("counting a note the right hand still holds together with the notes struck under it", () => {
      expect(firstCandidate(repeat(4, heldUnderMoving()))?.maxNotesRight).toBe(
        2,
      );
    });

    it("counting notes tied in at its first step as struck, since the excerpt starts with them", () => {
      expect(
        Analysis.analyse(
          "piece-1",
          measuresOf(repeat(4, thirds())),
          tiedIntoEveryMeasure(stepsOf(repeat(4, thirds()))),
        ).candidates[0]?.maxNotesRight,
      ).toBe(2);
    });

    it("counting the leger lines of the right hand's note furthest from its staff", () => {
      expect(firstCandidate(repeat(4, high()))?.rightHand?.legerLines).toBe(2);
    });

    it("noting the left hand in its usual clef when every step has the lower staff in bass clef", () => {
      expect(firstCandidate(fourMeasures)?.leftHand?.isInUsualClef).toBe(true);
    });

    it("noting the left hand out of its usual clef when a step has the lower staff in treble clef", () => {
      expect(
        Analysis.analyse(
          "piece-1",
          measuresOf(fourMeasures),
          stepsOf(fourMeasures).map(lowerTrebleAtSecond),
        ).candidates[0]?.leftHand?.isInUsualClef,
      ).toBe(false);
    });

    it("taking the tempo at its first step", () => {
      expect(firstCandidate(fourMeasures)?.tempoBpm).toBe(120);
    });
  });
}

function fitTests() {
  describe("fit", () => {
    it("counts the candidate's measures", () => {
      const candidate = firstCandidate(fourMeasures);
      expect(candidate && Analysis.fit(candidate).measures).toBe(4);
    });

    it("takes the mode from the key worked out", () => {
      const candidate = firstCandidate(fourMeasures);
      expect(
        candidate &&
          Analysis.fit({ ...candidate, key: Key.fromSignature("Minor", 0) })
            .mode,
      ).toBe("Minor");
    });

    it("takes the ranges only of the hands that play", () => {
      const candidate = firstCandidate(fourMeasures);
      expect(
        candidate &&
          Analysis.fit(
            withRanges([60, 67], [48, 55], {
              ...candidate,
              leftHand: undefined,
            }),
          ).ranges,
      ).toEqual([[60, 67]]);
    });

    it("takes the most notes struck together by either hand", () => {
      const candidate = firstCandidate(repeat(4, thirds()));
      expect(candidate && Analysis.fit(candidate).maxNotesPerHand).toBe(2);
    });
  });
}

function withRanges(
  right: readonly [number, number],
  left: readonly [number, number],
  candidate: Analysis.Candidate,
): Analysis.Candidate {
  return {
    ...candidate,
    segment: { ...candidate.segment, rightRange: right, leftRange: left },
  };
}

function currentTests() {
  describe("isCurrent", () => {
    it("is true for an analysis made by the current version", () => {
      expect(Analysis.isCurrent(analysed(fourMeasures))).toBe(true);
    });

    it("is false for an analysis made by another version", () => {
      expect(
        Analysis.isCurrent({
          ...analysed(fourMeasures),
          analyserVersion: Analysis.version - 1,
        }),
      ).toBe(false);
    });
  });
}

function codecTests() {
  describe("codec", () => {
    it("round-trips an analysis", () => {
      expect(
        roundTrip(Analysis.encode, Analysis.schema, analysed(fourMeasures)),
      ).toEqual(ok(analysed(fourMeasures)));
    });

    it("round-trips a candidate with a key", () => {
      expect(
        roundTrip(
          Analysis.encode,
          Analysis.schema,
          withKey(analysed(fourMeasures)),
        ),
      ).toEqual(ok(withKey(analysed(fourMeasures))));
    });

    it("round-trips an analysis with variants", () => {
      expect(
        roundTrip(Analysis.encode, Analysis.schema, analysed(leftHandTriads)),
      ).toEqual(ok(analysed(leftHandTriads)));
    });

    it("decodes a first-version analysis as not current", () => {
      expect(currentOf(firstVersionAnalysis())).toEqual(ok(false));
    });

    it("decodes a second-version analysis as not current", () => {
      expect(currentOf(secondVersionAnalysis())).toEqual(ok(false));
    });

    it("round-trips a segment whose hands do not play", () => {
      const segment = {
        ...silentSegment,
        rightRange: undefined,
        leftRange: undefined,
      };
      expect(roundTrip(Segment.encode, Segment.schema, segment)).toEqual(
        ok(segment),
      );
    });

    it("round-trips a segment with ranges", () => {
      const segment = {
        ...silentSegment,
        rightRange: [60, 72] as const,
        leftRange: [40, 55] as const,
      };
      expect(roundTrip(Segment.encode, Segment.schema, segment)).toEqual(
        ok(segment),
      );
    });
  });
}

function currentOf(json: Json): Result<string, boolean> {
  const decoded = parse(Analysis.schema, json);
  return decoded.ok ? ok(Analysis.isCurrent(decoded.value)) : decoded;
}

function withKey(analysis: Analysis.Analysis): Analysis.Analysis {
  return {
    ...analysis,
    candidates: analysis.candidates.map((candidate) => ({
      ...candidate,
      key: Key.fromSignature("Major", -2),
    })),
  };
}

function firstVersionAnalysis(): Json {
  return {
    pieceId: "piece-1",
    analyserVersion: 1,
    candidates: [{ segment: Segment.encode(silentSegment), patternIds: [] }],
  };
}

/** An analysis stored by the second version, which counted chord sizes for both hands together. */
function secondVersionAnalysis(): Json {
  return {
    pieceId: "piece-1",
    analyserVersion: 2,
    candidates: [
      {
        segment: Segment.encode(silentSegment),
        patternIds: [],
        timeSignature: { beats: 4, beatType: 4 },
        fifths: 0,
        key: null,
        maxNotesPerHand: 2,
        tempoBpm: 100,
      },
    ],
  };
}

function firstCandidate(bars: readonly Bar[]): Analysis.Candidate | undefined {
  return analysed(bars).candidates[0];
}

function roundTrip<A>(
  encode: (value: A) => Json,
  schema: z.ZodType<A>,
  value: A,
): Result<string, A> {
  return parse(schema, encode(value));
}

const silentSegment: Segment.Segment = {
  firstMeasure: 0,
  lastMeasure: 3,
  hasPickup: false,
  rightRange: undefined,
  leftRange: undefined,
  longestLeap: 0,
  notesPerMeasure: 0,
  asWritten: { longestLeap: 0, notesPerMeasure: 0 },
  closure: 0.5,
  crossesSection: false,
  tiedIn: [],
  leadsOn: [],
};

function analysed(bars: readonly Bar[]): Analysis.Analysis {
  return Analysis.analyse("piece-1", measuresOf(bars), stepsOf(bars));
}

/** Marks the notes of each measure's first step as tied from the measure before. */
function tiedIntoEveryMeasure(steps: readonly Step[]): Step[] {
  return steps.map((step) =>
    step.timestamp === step.measureStart
      ? {
          ...step,
          notes: step.notes.map((note) => ({
            ...note,
            tiedFromPrevious: true,
          })),
        }
      : step,
  );
}

/** Puts the lower staff in treble clef at the second step. */
function lowerTrebleAtSecond(step: Step, position: number): Step {
  return position === 1
    ? { ...step, clefs: { upper: "Treble", lower: "Treble" } }
    : step;
}

/** Four measures of whole-note chords: two notes in the right hand over three in the left. */
const leftHandTriads: Bar[] = repeat(
  4,
  chords([
    [
      [0, 4],
      [64, 72],
      [48, 52, 55],
    ],
  ]),
);

/** The steps with only one hand's notes and rests. */
function inHand(hand: Hand, steps: readonly Step[]): Step[] {
  return steps.map((step) => ({
    ...step,
    notes: step.notes.filter((note) => note.hand === hand),
    rests: step.rests.filter((rest) => rest.hand === hand),
  }));
}

const fourMeasures: Bar[] = repeat(4, running());

function running(): Bar {
  return chords([
    [[0, 1], [64], [48]],
    [[1, 1], [65], [48]],
    [[2, 1], [67], [48]],
    [[3, 1], [65], [48]],
  ]);
}

function waltz(): Bar {
  return chords([
    [[0, 1], [64], [48]],
    [[1, 1], [65], [48]],
    [[2, 1], [67], [48]],
  ]);
}

/** A whole-note C in the right hand, with a second voice moving in quarter notes from the second beat. */
function heldUnderMoving(): Bar {
  return chords([
    [[0, 4], [72], [48]],
    [[1, 1], [64], []],
    [[2, 1], [65], []],
    [[3, 1], [67], []],
  ]);
}

/** A measure that climbs to the C two leger lines above the treble staff. */
function high(): Bar {
  return chords([
    [[0, 1], [79], [48]],
    [[1, 1], [81], [48]],
    [[2, 1], [84], [48]],
    [[3, 1], [81], [48]],
  ]);
}

function thirds(): Bar {
  return chords([
    [[0, 1], [64, 67], [48]],
    [[1, 1], [65], [48]],
    [[2, 1], [67], [48]],
    [[3, 1], [65], [48]],
  ]);
}
