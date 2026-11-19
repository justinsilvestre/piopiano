import { utc } from "#core/time.ts";
import * as Fixtures from "#state/fixtures.ts";
import type { Piece } from "#state/library/piece.ts";
import * as Midi from "#state/midi.ts";
import * as Key from "#state/score/key.ts";
import type { Session as SessionRecord } from "#state/session.ts";
import * as Session from "#state/session.ts";
import * as Settings from "#state/settings.ts";
import type { Candidate } from "#state/sightReading/analysis.ts";
import * as Analysis from "#state/sightReading/analysis.ts";
import * as ExerciseIndex from "#state/sightReading/exerciseIndex.ts";
import type { PieceIndex as PieceIndexRecord } from "#state/sightReading/pieceIndex.ts";
import * as PieceIndex from "#state/sightReading/pieceIndex.ts";

const empty: SessionRecord = {
  data: {
    pieces: [],
    builtInChoices: [],
    sections: [],
    attempts: [],
    exercises: [],
    exerciseAttempts: [],
    scaleAttempts: [],
    sightReading: undefined,
    scales: undefined,
    settings: Settings.default_,
  },
  midi: Midi.unavailable,
  now: 0,
  zone: utc,
  heldKeys: [],
  assistantPassword: undefined,
  assistant: new Map(),
  deviceAnalyses: new Map(),
  builtIns: [],
  collections: [],
  shippedAnalysed: new Set(),
  builtInIndex: { kind: "NotRead" },
  builtInGrades: new Map(),
  deviceGrades: new Map(),
};

/** The index of a current analysis with one candidate of four measures of 4/4 in the major key of the given signature, single notes only. */
function analysisIn(fifths: number, pieceId: string): PieceIndexRecord {
  return PieceIndex.ofAnalysis({
    pieceId,
    analyserVersion: Analysis.version,
    candidates: [candidate(fifths)],
  });
}

function candidate(fifths: number): Candidate {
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
    patternIds: ["quarter-notes"],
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
  };
}

function ownPiece(id: string): Piece {
  return {
    id,
    title: id,
    composer: "",
    arranger: "",
    genre: undefined,
    period: undefined,
    fileName: `${id}.musicxml`,
    musicXml: "",
    chosenKey: undefined,
    filledByAssistant: [],
    addedAt: 0,
    lastOpenedAt: 0,
    edition: undefined,
  };
}

function gradeOf(pieceId: string, session: SessionRecord): number | undefined {
  return Session.pieceGrades(session).get(pieceId)?.grade;
}

const shippedMinuet: SessionRecord = Session.setShippedGrades(
  new Map([["minuet", { grade: 3, harderPassage: undefined }]]),
  empty,
);

describe("Session", () => {
  describe("pieceGrades", () => {
    it("gives the grade of a piece analysed on this device", () => {
      expect(
        gradeOf("own", Session.putDeviceAnalysis(analysisIn(0, "own"), empty)),
      ).toEqual(0);
    });

    it("gives no grade once a piece's analysis is removed", () => {
      expect(
        gradeOf(
          "own",
          Session.removeDeviceAnalysis(
            "own",
            Session.putDeviceAnalysis(analysisIn(0, "own"), empty),
          ),
        ),
      ).toEqual(undefined);
    });

    it("gives the grade shipped with a built-in piece", () => {
      expect(gradeOf("minuet", shippedMinuet)).toEqual(3);
    });

    it("prefers a shipped grade to the device's own", () => {
      expect(
        gradeOf(
          "minuet",
          Session.putDeviceAnalysis(analysisIn(0, "minuet"), shippedMinuet),
        ),
      ).toEqual(3);
    });

    it("uses the device's own grade for a built-in piece shipped without one", () => {
      expect(
        gradeOf(
          "minuet",
          Session.putDeviceAnalysis(analysisIn(0, "minuet"), empty),
        ),
      ).toEqual(0);
    });

    it("forgets the device's grades when its analyses are replaced", () => {
      expect(
        gradeOf(
          "own",
          Session.setDeviceAnalyses(
            new Map(),
            Session.putDeviceAnalysis(analysisIn(0, "own"), empty),
          ),
        ),
      ).toEqual(undefined);
    });
  });

  describe("isAnalysed", () => {
    it("counts a built-in piece that ships analysed", () => {
      expect(Session.isAnalysed(shippedMinuet, "minuet")).toEqual(true);
    });

    it("does not count a shipped analysis once the index cannot be read", () => {
      expect(
        Session.isAnalysed(
          { ...shippedMinuet, builtInIndex: { kind: "Unreadable" } },
          "minuet",
        ),
      ).toEqual(false);
    });
  });

  it("exerciseIndex draws on the analyses worked out on this device", () => {
    expect(
      ExerciseIndex.atLevel(
        1,
        Session.exerciseIndex(
          Session.putDeviceAnalysis(analysisIn(0, "own"), empty),
        ),
      )
        .filter((entry) => !entry.isAlternative)
        .map((entry) => entry.pieceId),
    ).toEqual(["own"]);
  });

  it("ownPiecesWaitingForAnalysis gives the user's pieces with no current analysis", () => {
    const session = Session.putDeviceAnalysis(analysisIn(0, "analysed"), {
      ...empty,
      data: {
        ...empty.data,
        pieces: [ownPiece("analysed"), ownPiece("new")],
      },
    });
    expect(
      Session.ownPiecesWaitingForAnalysis(session).map((each) => each.id),
    ).toEqual(["new"]);
  });

  it("isPreparingExercises holds while the built-in pieces' index is being read", () => {
    expect(
      Session.isPreparingExercises({
        ...empty,
        builtInIndex: { kind: "Reading" },
      }),
    ).toEqual(true);
  });
});
