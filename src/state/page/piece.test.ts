import { range } from "#core/basics.ts";
import { utc } from "#core/time.ts";
import { type AppAction, actions } from "#state/app/appAction.ts";
import type { Effect } from "#state/app/effect.ts";
import { note, step } from "#state/fixtures.ts";
import type { Piece as PieceRecord } from "#state/library/piece.ts";
import * as Section from "#state/library/section.ts";
import * as Midi from "#state/midi.ts";
import type { Mode, Model, SectionForm } from "#state/page/piece.ts";
import * as Piece from "#state/page/piece.ts";
import type { Session } from "#state/session.ts";
import * as Settings from "#state/settings.ts";

const session: Session = {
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
  now: 1000000,
  zone: utc,
  heldKeys: [],
  assistantPassword: undefined,
  assistant: new Map(),
  deviceAnalyses: new Map(),
  builtIns: [],
  collections: [],
  shippedAnalysed: new Set(),
  builtInGrades: new Map(),
  deviceGrades: new Map(),
  builtInIndex: { kind: "NotRead" },
};

const piece: PieceRecord = {
  id: "piece",
  title: "Piece",
  composer: "",
  arranger: "",
  genre: undefined,
  period: undefined,
  fileName: "",
  musicXml: "<score-partwise/>",
  chosenKey: undefined,
  filledByAssistant: [],
  addedAt: 0,
  lastOpenedAt: 0,
  edition: undefined,
};

/** A section covering both measures of the loaded score. */
const section = Section.wholePiece("section", 1, 2);

/** Two measures of quarter notes in the right hand. */
function loaded(open: (piece: PieceRecord) => Model): Model {
  const steps = range(0, 7).map((index) =>
    step(index, index * 0.25, [note("RightHand", 60 + index)]),
  );
  return Piece.update(
    session,
    actions.pieceScoreLoaded({
      steps,
      measures: [],
      firstMeasure: 1,
      lastMeasure: 2,
    }),
    open(piece),
  )[0];
}

/** The names of the page's requests among the effects, such as "RecordAttempt". */
const requestNames: ReadonlyMap<string, string> = new Map([
  ["piece/recordAttemptRequested", "RecordAttempt"],
  ["piece/createSectionRequested", "CreateSection"],
  ["piece/createSectionsRequested", "CreateSections"],
  ["piece/updateSectionRequested", "UpdateSection"],
  ["piece/updatePieceRequested", "UpdatePiece"],
  ["piece/deleteSectionRequested", "DeleteSection"],
  ["piece/keyPressedRequested", "KeyPressed"],
  ["piece/keyReleasedRequested", "KeyReleased"],
  ["piece/modeRememberedRequested", "ModeRemembered"],
  ["piece/wholeRunFinishedRequested", "WholeRunFinished"],
]);

function effectNames(effects: readonly Effect[]): string[] {
  return effects.flatMap((effect) => {
    const name =
      effect.type === "dispatch"
        ? requestNames.get(effect.action.type)
        : undefined;
    return name === undefined ? [] : [name];
  });
}

/** The effects of the last of the actions, each sent to the model the one before left. */
function effectsAfter(
  actionsToSend: readonly AppAction[],
  model: Model,
): readonly Effect[] {
  let current = model;
  let effects: readonly Effect[] = [];
  for (const action of actionsToSend)
    [current, effects] = Piece.update(session, action, current);
  return effects;
}

function effectsAfterPlaying(model: Model): readonly Effect[] {
  const [playing] = Piece.update(session, actions.pieceStartPressed(), {
    ...model,
    mode: "Perform",
  });
  return Piece.onPlaybackEnded(session, playing)[1];
}

function sectionForm(editing: Section.Section | undefined): SectionForm {
  return {
    editing,
    suggestion: undefined,
    name: "A",
    start: "1",
    end: "2",
    chosenKey: undefined,
    error: undefined,
  };
}

/** Each effect that stores something, and how to bring it about. */
const storingCases: readonly (readonly [
  string,
  (model: Model) => readonly Effect[],
])[] = [
  ["RecordAttempt", effectsAfterPlaying],
  [
    "CreateSection",
    (model) =>
      effectsAfter(
        [
          actions.pieceSectionFormChanged(sectionForm(undefined)),
          actions.pieceSectionFormSubmitted(),
        ],
        model,
      ),
  ],
  [
    "CreateSections",
    (model) =>
      effectsAfter(
        [
          actions.pieceDividePressed(section),
          actions.pieceMeasureTapped(2, undefined),
          actions.pieceDivisionFinished(),
        ],
        model,
      ),
  ],
  [
    "UpdateSection",
    (model) =>
      effectsAfter(
        [
          actions.pieceSectionFormChanged(sectionForm(section)),
          actions.pieceSectionFormSubmitted(),
        ],
        model,
      ),
  ],
  [
    "UpdatePiece",
    (model) => effectsAfter([actions.piecePieceKeyChosen(undefined)], model),
  ],
  [
    "DeleteSection",
    (model) =>
      effectsAfter(
        [
          actions.pieceDeleteSectionPressed("section"),
          actions.pieceDeleteSectionConfirmed("section"),
        ],
        model,
      ),
  ],
];

/** The names of the effects of a Learn run that plays every note of the loaded score from the cursor on. */
function effectNamesAfterLearning(model: Model): string[] {
  let current = modelAfter([actions.pieceStartPressed()], {
    ...model,
    mode: "Learn",
  });
  let names: string[] = [];
  for (const midi of range(60 + model.cursor, 67)) {
    const [next, effects] = Piece.onNoteOn(
      session,
      { kind: "Untimed" },
      midi,
      current,
    );
    current = next;
    names = effectNames(effects);
  }
  return names;
}

/** The model after each of the actions in turn. */
function modelAfter(actionsToSend: readonly AppAction[], model: Model): Model {
  return actionsToSend.reduce(
    (current, action) => Piece.update(session, action, current)[0],
    model,
  );
}

/** A library piece in the given mode, with the cursor moved to the second measure, which starts at step 4. */
function atSecondMeasure(mode: Mode): Model {
  return modelAfter(
    [actions.pieceModeChosen(mode), actions.pieceMeasureTapped(2, undefined)],
    loaded(Piece.init),
  );
}

const isIdle = (model: Model): boolean => model.activity.kind === "Idle";

const modes = ["Listen", "Learn", "Perform"] as const;

describe("Piece", () => {
  describe("when a mode starts", () => {
    for (const mode of modes)
      it(`begins ${Piece.modeLabel(mode)} at the cursor`, () => {
        expect(
          modelAfter([actions.pieceStartPressed()], atSecondMeasure(mode))
            .cursor,
        ).toBe(4);
      });
  });

  describe("when a run is stopped", () => {
    for (const mode of modes)
      it(`returns the cursor to where ${Piece.modeLabel(mode)} began`, () => {
        const started = modelAfter(
          [actions.pieceStartPressed()],
          atSecondMeasure(mode),
        );
        expect(
          modelAfter(
            [actions.pieceStopPressed()],
            Piece.onPlaybackPosition(6, started),
          ).cursor,
        ).toBe(4);
      });
  });

  describe("when listening is paused", () => {
    it("keeps the cursor where it stopped", () => {
      const started = modelAfter(
        [actions.pieceStartPressed()],
        atSecondMeasure("Listen"),
      );
      expect(
        modelAfter(
          [actions.piecePausePressed()],
          Piece.onPlaybackPosition(6, started),
        ).cursor,
      ).toBe(6);
    });

    it("returns to where listening began when stopped afterwards", () => {
      const started = modelAfter(
        [actions.pieceStartPressed()],
        atSecondMeasure("Listen"),
      );
      expect(
        modelAfter(
          [
            actions.piecePausePressed(),
            actions.pieceStartPressed(),
            actions.pieceStopPressed(),
          ],
          Piece.onPlaybackPosition(6, started),
        ).cursor,
      ).toBe(4);
    });
  });

  describe("when another mode is chosen during a run", () => {
    it("stops the run", () => {
      expect(
        isIdle(
          modelAfter(
            [actions.pieceStartPressed(), actions.pieceModeChosen("Listen")],
            atSecondMeasure("Learn"),
          ),
        ),
      ).toBe(true);
    });

    it("records nothing", () => {
      expect(
        effectNames(
          effectsAfter(
            [actions.pieceStartPressed(), actions.pieceModeChosen("Listen")],
            atSecondMeasure("Perform"),
          ),
        ).includes("RecordAttempt"),
      ).toBe(false);
    });
  });

  describe("when a section is deleted", () => {
    it("asks first, storing nothing", () => {
      expect(
        effectNames(
          effectsAfter(
            [actions.pieceDeleteSectionPressed("section")],
            loaded(Piece.init),
          ),
        ),
      ).toEqual([]);
    });
  });

  describe("for a generated piece", () => {
    for (const [name, effectsOf] of storingCases)
      it(`asks for no ${name}`, () => {
        expect(
          effectNames(effectsOf(loaded(Piece.initGenerated))).includes(name),
        ).toBe(false);
      });

    it("still passes on a key pressed on the screen", () => {
      expect(
        effectNames(
          effectsAfter(
            [actions.pieceScreenKeyPressed(60)],
            loaded(Piece.initGenerated),
          ),
        ),
      ).toEqual(["KeyPressed"]);
    });
  });

  describe("when a run through the whole score of a generated piece reaches its end", () => {
    it("reports it for a Perform run", () => {
      expect(
        effectNames(effectsAfterPlaying(loaded(Piece.initGenerated))).includes(
          "WholeRunFinished",
        ),
      ).toBe(true);
    });

    it("reports it for a Learn run", () => {
      expect(
        effectNamesAfterLearning(loaded(Piece.initGenerated)).includes(
          "WholeRunFinished",
        ),
      ).toBe(true);
    });
  });

  describe("when a run begun partway through a generated piece reaches its end", () => {
    const partway = () =>
      modelAfter(
        [actions.pieceMeasureTapped(2, undefined)],
        loaded(Piece.initGenerated),
      );

    it("does not report a whole run for a Perform run", () => {
      expect(
        effectNames(effectsAfterPlaying(partway())).includes(
          "WholeRunFinished",
        ),
      ).toBe(false);
    });

    it("does not report a whole run for a Learn run", () => {
      expect(
        effectNamesAfterLearning(partway()).includes("WholeRunFinished"),
      ).toBe(false);
    });
  });

  describe("for a library piece", () => {
    for (const [name, effectsOf] of storingCases)
      it(`asks for ${name}`, () => {
        expect(effectNames(effectsOf(loaded(Piece.init))).includes(name)).toBe(
          true,
        );
      });
  });
});
