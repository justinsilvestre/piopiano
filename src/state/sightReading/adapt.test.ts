import { filterMap } from "#core/list.ts";
import { handFit, handPart } from "#state/fixtures.ts";
import * as Key from "#state/score/key.ts";
import type { Mode } from "#state/score/keySignature.ts";
import type { Fitted } from "#state/sightReading/adapt.ts";
import * as Adapt from "#state/sightReading/adapt.ts";
import type { Candidate, Variant } from "#state/sightReading/analysis.ts";
import { noVariants } from "#state/sightReading/analysis.ts";
import type { Adaptation } from "#state/sightReading/exercise.ts";
import * as Pattern from "#state/sightReading/pattern.ts";

/**
 * Four measures of 4/4 in quarter notes for the right hand, in the given key signature, whose key is of the given mode.
 */
function candidateIn(fifths: number, mode: Mode | undefined): Candidate {
  return {
    segment: {
      firstMeasure: 0,
      lastMeasure: 3,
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
    patternIds: [
      ...filterMap(
        (each: Mode) => Pattern.keyPatternId([fifths, each]),
        mode === undefined ? [] : [mode],
      ),
      "time-4-4",
      "quarter-notes",
    ],
    timeSignature: { beats: 4, beatType: 4 },
    fifths,
    key: mode === undefined ? undefined : Key.fromSignature(mode, fifths),
    maxNotesRight: 1,
    maxNotesLeft: 0,
    tempoBpm: 100,
    pitchClasses: 0xfff,
    handParts: undefined,
    rightHand: handFit,
    leftHand: undefined,
    busiestHalfNote: 2,
    fingerprint: 0,
    longestIrregularTuplet: 0,
    variants: noVariants,
  };
}

function mapFitted<T>(
  fitted: Fitted | undefined,
  change: (fitted: Fitted) => T,
): T | undefined {
  return fitted === undefined ? undefined : change(fitted);
}

function targetFifths(fitted: Fitted): number[] {
  return filterMap(
    (adaptation: Adaptation) =>
      adaptation.kind === "Transposed" ? adaptation.targetFifths : undefined,
    fitted.adaptations,
  );
}

function keyPatternIds(fitted: Fitted): string[] {
  return fitted.patternIds.filter(
    (id) => Pattern.keyOfPattern(id) !== undefined,
  );
}

const augmentedIds = ["key-c-major", "time-4-4", "eighth-notes"];

/**
 * Four measures of 2/4 in sixteenth notes for the right hand, in C major, with its augmented variant in eighth notes.
 */
const inTwoFourWithSixteenths: Candidate = (() => {
  const candidate = candidateIn(0, "Major");
  const hand = {
    ...handFit,
    shortestValue: 0.0625,
    notesPerMeasure: 8,
    busiestHalfNote: 8,
  };
  return {
    ...candidate,
    patternIds: ["key-c-major", "time-2-4", "sixteenth-notes"],
    timeSignature: { beats: 2, beatType: 4 },
    tempoBpm: 60,
    rightHand: hand,
    busiestHalfNote: 8,
    variants: [
      {
        adaptations: [{ kind: "Augmented" }],
        patternIds: augmentedIds,
        pitchClasses: 0xfff,
        handParts: undefined,
        maxNotesRight: 1,
        maxNotesLeft: 0,
        rightHand: { ...hand, shortestValue: 0.125, busiestHalfNote: 4 },
        leftHand: undefined,
        rightRange: candidate.segment.rightRange,
        leftRange: undefined,
        busiestHalfNote: 4,
        notesPerMeasure: 4,
        longestLeap: 2,
      },
    ],
  };
})();

/**
 * A variant made by the given adaptations that leaves the candidate's music plain enough for Level 1.
 */
function plainVariant(
  adaptations: readonly Adaptation[],
  candidate: Candidate,
): Variant {
  return {
    adaptations,
    patternIds: ["key-c-major", "time-4-4", "quarter-notes"],
    pitchClasses: 0xfff,
    handParts: undefined,
    maxNotesRight: 1,
    maxNotesLeft: 0,
    rightHand: candidate.rightHand,
    leftHand: undefined,
    rightRange: candidate.segment.rightRange,
    leftRange: undefined,
    busiestHalfNote: 2,
    notesPerMeasure: 4,
    longestLeap: 2,
  };
}

/**
 * Four measures of 4/4 in which the right hand plays two-note chords, with its top line in quarter notes.
 */
const withRightChords: Candidate = (() => {
  const candidate = candidateIn(0, "Major");
  return {
    ...candidate,
    patternIds: [...candidate.patternIds, "two-note-chords"],
    maxNotesRight: 2,
    variants: [plainVariant([{ kind: "TopVoiceOnly" }], candidate)],
  };
})();

/**
 * Four measures of 4/4 in quarter notes for the right hand that fit Level 1 only once the given adaptations are made,
 * since as written the music has the given pattern of Level 8.
 */
function fittingOnlyWith(
  patternId: string,
  adaptations: readonly (readonly Adaptation[])[],
): Candidate {
  const candidate = candidateIn(0, "Major");
  return {
    ...candidate,
    patternIds: [...candidate.patternIds, patternId],
    variants: adaptations.map((each) => plainVariant(each, candidate)),
  };
}

/**
 * The candidate written in another key signature of the same mode, with the key pattern unchanged.
 */
function withFifths(fifths: number, candidate: Candidate): Candidate {
  return {
    ...candidate,
    fifths,
    key:
      candidate.key === undefined
        ? undefined
        : Key.fromSignature(candidate.key.mode, fifths),
  };
}

function withRightRange(
  range: readonly [number, number],
  candidate: Candidate,
): Candidate {
  return { ...candidate, segment: { ...candidate.segment, rightRange: range } };
}

function withSegmentLeap(semitones: number, candidate: Candidate): Candidate {
  return {
    ...candidate,
    segment: { ...candidate.segment, longestLeap: semitones },
  };
}

/**
 * A candidate in C major for both hands together, in which each hand moves by step in the given share of its moves.
 */
function withHands(rightShare: number, leftShare: number): Candidate {
  const candidate = candidateIn(0, "Major");
  const each = candidate.patternIds;
  return {
    ...candidate,
    segment: { ...candidate.segment, leftRange: [48, 55] },
    patternIds: [...candidate.patternIds, "hands-together"],
    maxNotesLeft: 1,
    handParts: { right: handPart(each), left: handPart(each) },
    rightHand:
      candidate.rightHand === undefined
        ? undefined
        : { ...candidate.rightHand, stepwiseShare: rightShare },
    leftHand:
      candidate.rightHand === undefined
        ? undefined
        : { ...candidate.rightHand, stepwiseShare: leftShare },
  };
}

/**
 * A candidate for both hands in the given key signature and mode whose right hand alone, with the given range, is in the given key.
 */
function withHandKey(
  fifths: number,
  mode: Mode,
  handKey: readonly [number, Mode],
  range: readonly [number, number],
): Candidate {
  const candidate = withRightRange(range, withHands(0.1, 0.1));
  const keyIds = filterMap(Pattern.keyPatternId, [handKey]);
  const handIds = [...keyIds, "time-4-4", "quarter-notes"];
  return {
    ...candidate,
    segment: { ...candidate.segment, leftRange: undefined },
    fifths,
    key: Key.fromSignature(mode, fifths),
    patternIds: [
      ...filterMap(Pattern.keyPatternId, [[fifths, mode] as const]),
      "time-4-4",
      "quarter-notes",
      "hands-together",
    ],
    handParts: {
      right: handPart(handIds, handKey[1]),
      left: handPart(handIds, handKey[1]),
    },
  };
}

function withoutHandsTogether(candidate: Candidate): Candidate {
  return {
    ...candidate,
    patternIds: candidate.patternIds.filter((id) => id !== "hands-together"),
  };
}

/** The pitch classes of the scale of A major, as a bit set with bit 0 for C. */
const aMajorScale = [9, 11, 1, 2, 4, 6, 8].reduce(
  (bits, pitchClass) => bits | (1 << pitchClass),
  0,
);

/** The pitch classes of the scale of A major without its G sharp. */
const aMajorWithoutGSharp = aMajorScale & ~(1 << 8);

/** A candidate in A major striking the given pitch classes. */
function inAMajor(pitchClasses: number): Candidate {
  return { ...candidateIn(3, "Major"), pitchClasses };
}

describe("SightReading.Adapt", () => {
  describe("toLevel, for an excerpt in a key signature Level 2 does not allow", () => {
    it("transposes a major excerpt into the nearest major key", () => {
      expect(
        mapFitted(Adapt.toLevel(2, candidateIn(-3, "Major")), targetFifths),
      ).toEqual([2]);
    });

    it("transposes an excerpt whose key is not found into the nearest signature the level allows in both modes", () => {
      expect(
        mapFitted(Adapt.toLevel(2, candidateIn(-3, undefined)), targetFifths),
      ).toEqual([-1]);
    });

    it("expects the key pattern of the key it transposes a minor excerpt into", () => {
      expect(
        mapFitted(Adapt.toLevel(2, candidateIn(-3, "Minor")), keyPatternIds),
      ).toEqual(["key-d-minor"]);
    });

    it("expects no key pattern when the excerpt's key is not found", () => {
      expect(
        mapFitted(Adapt.toLevel(2, candidateIn(-3, undefined)), keyPatternIds),
      ).toEqual([]);
    });
  });

  describe("toLevel, for an excerpt in A major at Level 1", () => {
    it("transposes it into G major", () => {
      expect(
        mapFitted(Adapt.toLevel(1, inAMajor(aMajorScale)), targetFifths),
      ).toEqual([1]);
    });

    it("expects the key pattern of G major when a G sharp becomes an F sharp", () => {
      expect(
        mapFitted(Adapt.toLevel(1, inAMajor(aMajorScale)), keyPatternIds),
      ).toEqual(["key-g-major"]);
    });

    it("expects no key pattern when no note becomes an F sharp", () => {
      expect(
        mapFitted(
          Adapt.toLevel(1, inAMajor(aMajorWithoutGSharp)),
          keyPatternIds,
        ),
      ).toEqual([]);
    });
  });

  describe("inNewKeys, at Level 2", () => {
    it("transposes a major excerpt into the major key the level adds", () => {
      expect(
        Adapt.inNewKeys(2, candidateIn(0, "Major")).map(targetFifths),
      ).toEqual([[2]]);
    });

    it("transposes an excerpt whose key is not found only into a signature the level allows in both modes", () => {
      expect(
        Adapt.inNewKeys(2, candidateIn(0, undefined)).map(targetFifths),
      ).toEqual([[1]]);
    });
  });

  describe("toLevel, at the Initial level", () => {
    it("keeps a C major excerpt in its key-note position as written", () => {
      expect(
        Adapt.toLevel(0, withRightRange([60, 67], candidateIn(0, "Major")))
          ?.adaptations,
      ).toEqual([]);
    });

    it("transposes a G major excerpt from its key note into C major", () => {
      expect(
        mapFitted(
          Adapt.toLevel(0, withRightRange([67, 74], candidateIn(1, "Major"))),
          targetFifths,
        ),
      ).toEqual([0]);
    });

    it("keeps a D minor excerpt with staccato and whole-measure rests as written", () => {
      const inDMinor = withRightRange([62, 69], candidateIn(-1, "Minor"));
      expect(
        Adapt.toLevel(0, {
          ...inDMinor,
          patternIds: [
            ...inDMinor.patternIds,
            "staccato",
            "whole-measure-rests",
          ],
          tempoBpm: 72,
        })?.adaptations,
      ).toEqual([]);
    });

    it("refuses an excerpt that leaves the key-note position", () => {
      expect(
        Adapt.toLevel(0, withRightRange([62, 69], candidateIn(0, "Major"))),
      ).toBeUndefined();
    });

    it("refuses an excerpt whose key is not found", () => {
      expect(
        Adapt.toLevel(0, withRightRange([60, 67], candidateIn(0, undefined))),
      ).toBeUndefined();
    });
  });

  describe("toLevel, at Level 1", () => {
    it("refuses music whose grade as a piece is above the level", () => {
      expect(
        Adapt.toLevel(1, withSegmentLeap(24, candidateIn(0, "Major"))),
      ).toBeUndefined();
    });

    it("keeps the left hand alone when it alone carries the melody", () => {
      expect(Adapt.toLevel(1, withHands(0.1, 0.8))?.adaptations).toEqual([
        { kind: "OneHand", value: "LeftHand" },
      ]);
    });

    it("keeps the right hand alone when both hands move by step", () => {
      expect(Adapt.toLevel(1, withHands(0.8, 0.8))?.adaptations).toEqual([
        { kind: "OneHand", value: "RightHand" },
      ]);
    });

    it("transposes into a farther key when the nearest would move the right hand onto leger lines", () => {
      expect(
        mapFitted(
          Adapt.toLevel(1, withRightRange([76, 79], candidateIn(-3, "Major"))),
          targetFifths,
        ),
      ).toEqual([0]);
    });

    it("keeps the right hand alone when neither hand moves by step", () => {
      expect(Adapt.toLevel(1, withHands(0.1, 0.1))?.adaptations).toEqual([
        { kind: "OneHand", value: "RightHand" },
      ]);
    });
  });

  describe("toLevel, for music that fits only once its notes or rhythm change", () => {
    it("doubles the note values of sixteenth notes in 2/4", () => {
      expect(Adapt.toLevel(1, inTwoFourWithSixteenths)?.adaptations).toEqual([
        { kind: "Augmented" },
      ]);
    });

    it("expects the patterns of the augmented music", () => {
      expect(Adapt.toLevel(1, inTwoFourWithSixteenths)?.patternIds).toEqual(
        augmentedIds,
      );
    });

    it("leaves music that fits as written unchanged", () => {
      expect(Adapt.toLevel(3, inTwoFourWithSixteenths)?.adaptations).toEqual(
        [],
      );
    });

    it("keeps the right hand's top line of chords", () => {
      expect(Adapt.toLevel(1, withRightChords)?.adaptations).toEqual([
        { kind: "TopVoiceOnly" },
      ]);
    });

    it("takes away ornaments", () => {
      expect(
        Adapt.toLevel(
          1,
          fittingOnlyWith("ornaments", [[{ kind: "OrnamentsRemoved" }]]),
        )?.adaptations,
      ).toEqual([{ kind: "OrnamentsRemoved" }]);
    });

    it("prefers the lightest variant that fits", () => {
      expect(
        Adapt.toLevel(
          1,
          fittingOnlyWith("three-part-chords", [
            [{ kind: "ThinnedChords" }],
            [
              { kind: "ThinnedChords" },
              { kind: "OctaveShift", hand: "RightHand", octaves: -1 },
            ],
          ]),
        )?.adaptations,
      ).toEqual([{ kind: "ThinnedChords" }]);
    });

    it("moves a hand by an octave together with a transposition", () => {
      expect(
        Adapt.toLevel(
          1,
          withFifths(
            -3,
            fittingOnlyWith("leger-lines", [
              [{ kind: "OctaveShift", hand: "RightHand", octaves: -1 }],
            ]),
          ),
        )?.adaptations,
      ).toEqual([
        { kind: "OctaveShift", hand: "RightHand", octaves: -1 },
        { kind: "Transposed", semitones: 2, targetFifths: -1, mode: "Major" },
      ]);
    });

    it("does not take the top line above Level 3", () => {
      expect(
        Adapt.toLevel(4, {
          ...withRightChords,
          patternIds: ["time-4-4", "quarter-notes", "three-part-chords"],
        }),
      ).toBeUndefined();
    });
  });

  describe("toLevel, for both hands whose right hand alone is in another mode", () => {
    describe("when the excerpt is major and its right hand is in the relative minor", () => {
      it("keeps the right hand alone, moved by the hand's mode", () => {
        expect(
          Adapt.toLevel(0, withHandKey(2, "Major", [2, "Minor"], [59, 66]))
            ?.adaptations,
        ).toEqual([
          { kind: "Transposed", semitones: 3, targetFifths: -1, mode: "Minor" },
          { kind: "OneHand", value: "RightHand" },
        ]);
      });

      it("expects the hand's key in the target signature", () => {
        expect(
          mapFitted(
            Adapt.toLevel(0, withHandKey(2, "Major", [2, "Minor"], [59, 66])),
            keyPatternIds,
          ),
        ).toEqual(["key-d-minor"]);
      });
    });

    describe("when the excerpt is minor and its right hand is in the relative major", () => {
      it("keeps the right hand alone, moved by the hand's mode", () => {
        expect(
          Adapt.toLevel(0, withHandKey(2, "Minor", [2, "Major"], [62, 69]))
            ?.adaptations,
        ).toEqual([
          { kind: "Transposed", semitones: -2, targetFifths: 0, mode: "Major" },
          { kind: "OneHand", value: "RightHand" },
        ]);
      });

      it("expects the hand's key in the target signature", () => {
        expect(
          mapFitted(
            Adapt.toLevel(0, withHandKey(2, "Minor", [2, "Major"], [62, 69])),
            keyPatternIds,
          ),
        ).toEqual(["key-c-major"]);
      });
    });

    it("moves both hands into a major key, by the excerpt's mode", () => {
      expect(
        mapFitted(
          Adapt.toLevel(
            3,
            withoutHandsTogether(
              withHandKey(-4, "Major", [-4, "Minor"], [66, 73]),
            ),
          ),
          targetFifths,
        ),
      ).toEqual([1]);
    });
  });
});
