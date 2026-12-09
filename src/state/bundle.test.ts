import { ok } from "#core/result.ts";
import { parse, parseJson } from "#core/schema.ts";
import * as Bundle from "#state/bundle.ts";
import type { Choice } from "#state/library/builtIn.ts";
import type { Piece } from "#state/library/piece.ts";
import type { Section } from "#state/library/section.ts";
import type { Attempt } from "#state/progress/attempt.ts";
import type { Attempt as ScaleAttempt } from "#state/scales/attempt.ts";
import type { Scales } from "#state/scales.ts";
import * as Settings from "#state/settings.ts";
import type { Exercise } from "#state/sightReading/exercise.ts";
import type { ExerciseAttempt } from "#state/sightReading/exerciseAttempt.ts";
import * as SightReading from "#state/sightReading.ts";

function piece(id: string, openedAt: number): Piece {
  return {
    id,
    title: `Title ${id}`,
    composer: "",
    arranger: "",
    genre: undefined,
    period: undefined,
    fileName: `${id}.musicxml`,
    musicXml: "<score/>",
    chosenKey: undefined,
    filledByAssistant: [],
    addedAt: 0,
    lastOpenedAt: openedAt,
    edition: undefined,
  };
}

function section(name: string, updatedAt: number): Section {
  return {
    id: "s",
    pieceId: "p",
    name,
    startMeasure: 1,
    endMeasure: 4,
    chosenKey: undefined,
    createdAt: 0,
    updatedAt,
  };
}

function attempt(id: string): Attempt {
  return {
    id,
    pieceId: "p",
    sectionId: "p",
    mode: "LearnMode",
    hands: "Both",
    tempoPercent: 100,
    accuracy: 0.9,
    timing: undefined,
    wrongNotes: 1,
    stepsPlayed: 9,
    startedAt: 5,
    durationMs: 1000,
    mistakes: undefined,
    partialFrom: undefined,
  };
}

function exercise(id: string, createdAt: number): Exercise {
  return {
    id,
    pieceId: "p",
    firstMeasure: 0,
    lastMeasure: 3,
    adaptations: [],
    level: 1,
    patternIds: [],
    tempoBpm: 60,
    musicXml: "<score-partwise/>",
    createdAt,
  };
}

function exerciseAttempt(id: string): ExerciseAttempt {
  return {
    id,
    exerciseId: "e",
    kind: "Daily",
    notes: 1,
    timing: 1,
    flow: 1,
    patternResults: [],
    tempoBpm: 60,
    startedAt: 5,
    durationMs: 1000,
  };
}

function scaleAttempt(id: string): ScaleAttempt {
  return {
    id,
    itemId: "scale.c-major.right.1-octave",
    kind: "Daily",
    level: 0,
    notes: 1,
    timing: 1,
    flow: 1,
    tempoBpm: 54,
    startedAt: 5,
    durationMs: 1000,
  };
}

function scalesSetAt(millis: number): Scales {
  return { level: 2, levelSetAt: millis, dailyGoal: 3 };
}

const settingsText = JSON.stringify(Settings.encode(Settings.default_));

/** A bundle in format 3, the last one before scales and arpeggios. */
const formatThreeBundle = `{"formatVersion": 3, "exportedAt": 99, "attempts": [], "pieces": [], "sections": [], "builtInChoices": [],
    "exercises": [], "exerciseAttempts": [], "sightReading": null, "settings": ${settingsText}}`;

function sightReadingSetAt(millis: number): SightReading.SightReading {
  return { ...SightReading.default_, levelSetAt: millis };
}

const empty: Bundle.Data = {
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
};

function builtInChoice(id: string, openedAt: number): Choice {
  return { id, chosenKey: { kind: "ChoseNoKey" }, lastOpenedAt: openedAt };
}

const olderBundle = `{"formatVersion": 1, "exportedAt": 99, "attempts": [],
    "pieces": [{"id": "p", "title": "Study", "composer": "", "fileName": "study.musicxml", "musicXml": "<score/>", "addedAt": 1, "lastOpenedAt": 2}],
    "sections": [{"id": "s", "pieceId": "p", "name": "A", "startMeasure": 1, "endMeasure": 4, "createdAt": 7, "updatedAt": 7}],
    "settings": ${settingsText}}`;

function roundTrip(bundle: Bundle.Bundle) {
  return parse(Bundle.schema, Bundle.encode(bundle));
}

describe("Bundle", () => {
  describe("when encoded and decoded", () => {
    it("returns the same data", () => {
      const bundle = {
        exportedAt: 99,
        data: { ...empty, pieces: [piece("a", 1)], attempts: [attempt("x")] },
      };
      expect(roundTrip(bundle)).toEqual(ok(bundle));
    });

    it("keeps the keys the user chose", () => {
      const bundle = {
        exportedAt: 99,
        data: {
          ...empty,
          pieces: [{ ...piece("a", 1), chosenKey: { kind: "ChoseNoKey" } }],
          sections: [{ ...section("A", 1), chosenKey: { kind: "ChoseNoKey" } }],
        },
      } satisfies Bundle.Bundle;
      expect(roundTrip(bundle)).toEqual(ok(bundle));
    });

    it("reads pieces and sections exported before keys could be chosen as having no chosen key", () => {
      const decoded = parseJson(Bundle.schema, olderBundle);
      expect(
        decoded.ok
          ? [
              decoded.value.data.pieces.map((each) => each.chosenKey),
              decoded.value.data.sections.map((each) => each.chosenKey),
            ]
          : decoded,
      ).toEqual([[undefined], [undefined]]);
    });

    it("carries exercises, exercise attempts, and the sight-reading record", () => {
      const bundle = {
        exportedAt: 99,
        data: {
          ...empty,
          exercises: [exercise("e", 1)],
          exerciseAttempts: [exerciseAttempt("x")],
          sightReading: sightReadingSetAt(4),
        },
      };
      expect(roundTrip(bundle)).toEqual(ok(bundle));
    });

    it("reads a version 1 bundle as having no exercises", () => {
      const decoded = parseJson(Bundle.schema, olderBundle);
      expect(
        decoded.ok
          ? [
              decoded.value.data.exercises,
              decoded.value.data.exerciseAttempts,
              decoded.value.data.sightReading,
            ]
          : decoded,
      ).toEqual([[], [], undefined]);
    });

    it("carries scale attempts and the scales record", () => {
      const bundle = {
        exportedAt: 99,
        data: {
          ...empty,
          scaleAttempts: [scaleAttempt("x")],
          scales: scalesSetAt(4),
        },
      };
      expect(roundTrip(bundle)).toEqual(ok(bundle));
    });

    it("reads a version 3 bundle as having no scale data", () => {
      const decoded = parseJson(Bundle.schema, formatThreeBundle);
      expect(
        decoded.ok
          ? [decoded.value.data.scaleAttempts, decoded.value.data.scales]
          : decoded,
      ).toEqual([[], undefined]);
    });

    it("carries the choices made for built-in pieces", () => {
      const bundle = {
        exportedAt: 99,
        data: { ...empty, builtInChoices: [builtInChoice("bach-minuet", 3)] },
      };
      expect(roundTrip(bundle)).toEqual(ok(bundle));
    });

    it("reads a version 1 bundle as having no choices for built-in pieces", () => {
      const decoded = parseJson(Bundle.schema, olderBundle);
      expect(decoded.ok ? decoded.value.data.builtInChoices : decoded).toEqual(
        [],
      );
    });

    it("rejects a bundle from a newer format", () => {
      expect(parseJson(Bundle.schema, '{"formatVersion": 99}').ok).toEqual(
        false,
      );
    });
  });

  describe("when merged", () => {
    it("keeps the newer choice for a built-in piece present in both", () => {
      expect(
        Bundle.merge(
          { ...empty, builtInChoices: [builtInChoice("b", 1)] },
          { ...empty, builtInChoices: [builtInChoice("b", 5)] },
        ).builtInChoices.map((choice) => choice.lastOpenedAt),
      ).toEqual([5]);
    });

    it("adds pieces that were not present", () => {
      expect(
        Bundle.merge(
          { ...empty, pieces: [piece("b", 2)] },
          { ...empty, pieces: [piece("a", 1)] },
        ).pieces.map((each) => each.id),
      ).toEqual(["b", "a"]);
    });

    it("keeps the newer copy of a piece present in both", () => {
      expect(
        Bundle.merge(
          {
            ...empty,
            pieces: [
              { ...piece("a", 9), title: "Newer", fileName: "", musicXml: "" },
            ],
          },
          { ...empty, pieces: [piece("a", 1)] },
        ).pieces.map((each) => each.title),
      ).toEqual(["Newer"]);
    });

    it("keeps the existing copy when it is newer", () => {
      expect(
        Bundle.merge(
          { ...empty, pieces: [piece("a", 1)] },
          {
            ...empty,
            pieces: [
              {
                ...piece("a", 9),
                title: "Existing",
                fileName: "",
                musicXml: "",
              },
            ],
          },
        ).pieces.map((each) => each.title),
      ).toEqual(["Existing"]);
    });

    it("keeps the more recently changed copy of a section present in both", () => {
      expect(
        Bundle.merge(
          { ...empty, sections: [section("Imported", 1)] },
          { ...empty, sections: [section("Edited here", 9)] },
        ).sections.map((each) => each.name),
      ).toEqual(["Edited here"]);
    });

    it("does not duplicate attempts", () => {
      expect(
        Bundle.merge(
          { ...empty, attempts: [attempt("x"), attempt("y")] },
          { ...empty, attempts: [attempt("x")] },
        ).attempts.length,
      ).toEqual(2);
    });

    it("does not duplicate exercise attempts", () => {
      expect(
        Bundle.merge(
          {
            ...empty,
            exerciseAttempts: [exerciseAttempt("x"), exerciseAttempt("y")],
          },
          { ...empty, exerciseAttempts: [exerciseAttempt("x")] },
        ).exerciseAttempts.length,
      ).toEqual(2);
    });

    it("does not duplicate scale attempts", () => {
      expect(
        Bundle.merge(
          { ...empty, scaleAttempts: [scaleAttempt("x"), scaleAttempt("y")] },
          { ...empty, scaleAttempts: [scaleAttempt("x")] },
        ).scaleAttempts.map((each) => each.id),
      ).toEqual(["x", "y"]);
    });

    it("keeps the scales record with the later level date", () => {
      expect(
        Bundle.merge(
          { ...empty, scales: scalesSetAt(9) },
          { ...empty, scales: scalesSetAt(3) },
        ).scales,
      ).toEqual(scalesSetAt(9));
    });

    it("keeps the existing scales record when it is later", () => {
      expect(
        Bundle.merge(
          { ...empty, scales: scalesSetAt(3) },
          { ...empty, scales: scalesSetAt(9) },
        ).scales,
      ).toEqual(scalesSetAt(9));
    });

    it("takes the only scales record present", () => {
      expect(
        Bundle.merge(
          { ...empty, scales: scalesSetAt(3) },
          { ...empty, scales: undefined },
        ).scales,
      ).toEqual(scalesSetAt(3));
    });

    it("keeps the newer copy of an exercise present in both", () => {
      expect(
        Bundle.merge(
          {
            ...empty,
            exercises: [{ ...exercise("e", 9), pieceId: "new", musicXml: "" }],
          },
          { ...empty, exercises: [exercise("e", 1)] },
        ).exercises.map((each) => each.pieceId),
      ).toEqual(["new"]);
    });

    it("keeps the sight-reading record with the later level date", () => {
      expect(
        Bundle.merge(
          { ...empty, sightReading: sightReadingSetAt(9) },
          { ...empty, sightReading: sightReadingSetAt(3) },
        ).sightReading,
      ).toEqual(sightReadingSetAt(9));
    });

    it("keeps the existing sight-reading record when it is later", () => {
      expect(
        Bundle.merge(
          { ...empty, sightReading: sightReadingSetAt(3) },
          { ...empty, sightReading: sightReadingSetAt(9) },
        ).sightReading,
      ).toEqual(sightReadingSetAt(9));
    });

    it("takes the only sight-reading record present", () => {
      expect(
        Bundle.merge(
          { ...empty, sightReading: undefined },
          { ...empty, sightReading: sightReadingSetAt(3) },
        ).sightReading,
      ).toEqual(sightReadingSetAt(3));
    });
  });
});
