import { range } from "#core/basics.ts";
import { utc } from "#core/time.ts";
import { type AppAction, actions } from "#state/app/appAction.ts";
import { note, step } from "#state/fixtures.ts";
import type { Piece as PieceRecord } from "#state/library/piece.ts";
import * as Section from "#state/library/section.ts";
import * as Midi from "#state/midi.ts";
import type { Mode, Model, SectionForm } from "#state/page/piece.ts";
import * as Piece from "#state/page/piece.ts";
import * as PieceReview from "#state/page/pieceReview.ts";
import type { Attempt } from "#state/progress/attempt.ts";
import type { Hands } from "#state/score/hand.ts";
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

/** The kinds of the page's requests, such as "RecordAttempt". */
function requestKinds(requests: readonly Piece.AppRequest[]): string[] {
  return requests.map((request) => request.kind);
}

/** The requests of the last of the actions, each sent to the model the one before left. */
function requestsAfter(
  actionsToSend: readonly AppAction[],
  model: Model,
): readonly Piece.AppRequest[] {
  let current = model;
  let requests: readonly Piece.AppRequest[] = [];
  for (const action of actionsToSend)
    [current, , requests] = Piece.update(session, action, current);
  return requests;
}

function requestsAfterPlaying(model: Model): readonly Piece.AppRequest[] {
  const [playing] = Piece.update(session, actions.pieceStartPressed(), {
    ...model,
    mode: "Perform",
  });
  return Piece.onPlaybackEnded(session, playing)[2];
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

/** Each request that stores something, and how to bring it about. */
const storingCases: readonly (readonly [
  string,
  (model: Model) => readonly Piece.AppRequest[],
])[] = [
  ["RecordAttempt", requestsAfterPlaying],
  [
    "CreateSection",
    (model) =>
      requestsAfter(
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
      requestsAfter(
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
      requestsAfter(
        [
          actions.pieceSectionFormChanged(sectionForm(section)),
          actions.pieceSectionFormSubmitted(),
        ],
        model,
      ),
  ],
  [
    "UpdatePiece",
    (model) => requestsAfter([actions.piecePieceKeyChosen(undefined)], model),
  ],
  [
    "DeleteSection",
    (model) =>
      requestsAfter(
        [
          actions.pieceDeleteSectionPressed("section"),
          actions.pieceDeleteSectionConfirmed("section"),
        ],
        model,
      ),
  ],
];

/** The kinds of the requests of a Learn run that plays every note of the loaded score from the cursor on. */
function requestKindsAfterLearning(model: Model): string[] {
  let current = modelAfter([actions.pieceStartPressed()], {
    ...model,
    mode: "Learn",
  });
  let names: string[] = [];
  for (const midi of range(60 + model.cursor, 67)) {
    const [next, , requests] = Piece.onNoteOn(
      session,
      { kind: "Untimed" },
      midi,
      current,
    );
    current = next;
    names = requestKinds(requests);
  }
  return names;
}

/** A library piece of eight steps, each with a note in both hands, opened in the given mode with the given hands. */
function twoHanded(hands: Hands, mode: Mode = "Learn"): Model {
  const steps = range(0, 7).map((index) =>
    step(index, index * 0.25, [
      note("RightHand", 72 + index),
      note("LeftHand", 48 + index),
    ]),
  );
  return Piece.update(
    session,
    actions.pieceScoreLoaded({
      steps,
      measures: [],
      firstMeasure: 1,
      lastMeasure: 2,
    }),
    { ...Piece.init(piece), mode, hands },
  )[0];
}

/** A Perform run with both hands that has reached step 4 when only the left hand is chosen. */
function performingAfterHandsChange(): Model {
  const started = modelAfter(
    [actions.pieceStartPressed()],
    twoHanded("Both", "Perform"),
  );
  return modelAfter(
    [actions.pieceHandsChosen("LeftOnly")],
    Piece.onPlaybackPosition(4, started),
  );
}

/** The hands a Perform run expects, or `undefined` when no Perform run is under way. */
function performedHands(model: Model): Hands | undefined {
  return model.activity.kind === "Performing"
    ? model.activity.engine.config.hands
    : undefined;
}

/** The cursor after starting Learn mode with some hands, choosing others, and striking a key. */
function cursorAfterHandsChange(
  startHands: Hands,
  chosenHands: Hands,
  midi: number,
): number {
  const learning = modelAfter(
    [actions.pieceStartPressed(), actions.pieceHandsChosen(chosenHands)],
    twoHanded(startHands),
  );
  return Piece.onNoteOn(session, { kind: "Untimed" }, midi, learning)[0].cursor;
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
        requestKinds(
          requestsAfter(
            [actions.pieceStartPressed(), actions.pieceModeChosen("Listen")],
            atSecondMeasure("Perform"),
          ),
        ).includes("RecordAttempt"),
      ).toBe(false);
    });
  });

  describe("when other hands are chosen during a Learn run", () => {
    it("moves on when the left hand alone plays the step", () => {
      expect(cursorAfterHandsChange("Both", "LeftOnly", 48)).toBe(1);
    });

    it("moves on when the right hand alone plays the step", () => {
      expect(cursorAfterHandsChange("Both", "RightOnly", 72)).toBe(1);
    });

    it("waits for both hands after switching back to both", () => {
      expect(cursorAfterHandsChange("LeftOnly", "Both", 48)).toBe(0);
    });

    it("stops when the chosen hands have nothing left to play", () => {
      expect(
        isIdle(
          modelAfter(
            [actions.pieceStartPressed(), actions.pieceHandsChosen("LeftOnly")],
            { ...loaded(Piece.init), mode: "Learn" },
          ),
        ),
      ).toBe(true);
    });
  });

  describe("when other hands are chosen during a Perform run", () => {
    it("starts the run over from where it began", () => {
      expect(performingAfterHandsChange().cursor).toBe(0);
    });

    it("counts in again", () => {
      const { activity } = performingAfterHandsChange();
      expect(
        activity.kind === "Performing" ? activity.position : "not performing",
      ).toBeUndefined();
    });

    it("expects only the hands now chosen", () => {
      expect(performedHands(performingAfterHandsChange())).toBe("LeftOnly");
    });
  });

  describe("when a section is deleted", () => {
    it("asks first, storing nothing", () => {
      expect(
        requestKinds(
          requestsAfter(
            [actions.pieceDeleteSectionPressed("section")],
            loaded(Piece.init),
          ),
        ),
      ).toEqual([]);
    });
  });

  describe("for a generated piece", () => {
    for (const [name, requestsOf] of storingCases)
      it(`asks for no ${name}`, () => {
        expect(
          requestKinds(requestsOf(loaded(Piece.initGenerated))).includes(name),
        ).toBe(false);
      });

    it("still passes on a key pressed on the screen", () => {
      expect(
        requestKinds(
          requestsAfter(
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
        requestKinds(
          requestsAfterPlaying(loaded(Piece.initGenerated)),
        ).includes("WholeRunFinished"),
      ).toBe(true);
    });

    it("reports it for a Learn run", () => {
      expect(
        requestKindsAfterLearning(loaded(Piece.initGenerated)).includes(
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
        requestKinds(requestsAfterPlaying(partway())).includes(
          "WholeRunFinished",
        ),
      ).toBe(false);
    });

    it("does not report a whole run for a Learn run", () => {
      expect(
        requestKindsAfterLearning(partway()).includes("WholeRunFinished"),
      ).toBe(false);
    });
  });

  describe("for a library piece", () => {
    for (const [name, requestsOf] of storingCases)
      it(`asks for ${name}`, () => {
        expect(
          requestKinds(requestsOf(loaded(Piece.init))).includes(name),
        ).toBe(true);
      });
  });
});

describe("Piece.update", () => {
  describe("when note colors are toggled from the More menu", () => {
    it("saves the settings with note colors turned on", () => {
      expect(
        requestsAfter(
          [actions.pieceNoteColorsToggled()],
          loaded(Piece.init),
        ).map((request) =>
          request.kind === "SaveSettings"
            ? request.settings.noteColors.enabled
            : undefined,
        ),
      ).toEqual([true]);
    });
  });
});

/** A Learn run over the loaded score with a wrong key struck at the first step of each measure. */
function learnedWithMistakes(model: Model): Model {
  let current = modelAfter([actions.pieceStartPressed()], {
    ...model,
    mode: "Learn",
  });
  for (const midi of [50, 60, 61, 62, 63, 50, 64, 65, 66, 67])
    [current] = Piece.onNoteOn(session, { kind: "Untimed" }, midi, current);
  return current;
}

/** The measures with mistakes on the score, as the score sheet is told them. */
function reviewedMeasures(model: Model): string {
  return PieceReview.mistakeMeasuresAttribute(model.review);
}

describe("Piece.update reviewing mistakes", () => {
  describe("when a Learn run ends with mistakes", () => {
    it("shows the measures they were made in", () => {
      expect(reviewedMeasures(learnedWithMistakes(loaded(Piece.init)))).toBe(
        "1:1,2:1",
      );
    });
  });

  describe("when a Perform run ends with every note missed", () => {
    it("shows each missed step as a mistake", () => {
      const [playing] = Piece.update(session, actions.pieceStartPressed(), {
        ...loaded(Piece.init),
        mode: "Perform",
      });
      expect(reviewedMeasures(Piece.onPlaybackEnded(session, playing)[0])).toBe(
        "1:4,2:4",
      );
    });
  });

  describe("when the summary is dismissed", () => {
    it("still shows the mistakes", () => {
      expect(
        reviewedMeasures(
          modelAfter(
            [actions.pieceSummaryDismissed()],
            learnedWithMistakes(loaded(Piece.init)),
          ),
        ),
      ).toBe("1:1,2:1");
    });
  });

  describe("when another run starts", () => {
    it("clears the mistakes", () => {
      expect(
        modelAfter(
          [actions.pieceAgainPressed()],
          learnedWithMistakes(loaded(Piece.init)),
        ).review,
      ).toBeUndefined();
    });
  });

  describe("when another section is selected", () => {
    it("clears the mistakes", () => {
      expect(
        modelAfter(
          [actions.pieceSectionSelected("section")],
          learnedWithMistakes(loaded(Piece.init)),
        ).review,
      ).toBeUndefined();
    });
  });

  describe("when a past attempt's mistakes are shown", () => {
    const attempt: Attempt = {
      id: "attempt",
      pieceId: "piece",
      sectionId: "piece",
      mode: "LearnMode",
      hands: "Both",
      tempoPercent: 100,
      accuracy: 0.9,
      timing: undefined,
      wrongNotes: 1,
      stepsPlayed: 8,
      startedAt: 0,
      durationMs: 1000,
      mistakes: [{ step: 5, wrong: [50], missed: [] }],
    };

    it("shows that attempt's mistakes", () => {
      expect(
        reviewedMeasures(
          modelAfter(
            [actions.pieceShowMistakesPressed(attempt)],
            loaded(Piece.init),
          ),
        ),
      ).toBe("2:1");
    });

    it("closes the section menu", () => {
      expect(
        modelAfter(
          [
            actions.pieceMenuToggled("SectionMenu"),
            actions.pieceShowMistakesPressed(attempt),
          ],
          loaded(Piece.init),
        ).openMenu,
      ).toBe("NoMenu");
    });

    it("selects the attempt's section", () => {
      expect(
        modelAfter(
          [actions.pieceShowMistakesPressed({ ...attempt, sectionId: "A" })],
          loaded(Piece.init),
        ).selectedSectionId,
      ).toBe("A");
    });
  });
});
