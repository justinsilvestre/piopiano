import { range } from "#core/basics.ts";
import { utc } from "#core/time.ts";
import { type AppAction, actions } from "#state/app/appAction.ts";
import { focus } from "#state/app/effect.ts";
import { lasting, note, step } from "#state/fixtures.ts";
import type { Piece as PieceRecord } from "#state/library/piece.ts";
import * as Section from "#state/library/section.ts";
import * as Midi from "#state/midi.ts";
import type { Mode, Model, SectionForm } from "#state/page/piece.ts";
import * as Piece from "#state/page/piece.ts";
import * as PieceReview from "#state/page/pieceReview.ts";
import * as PieceSummary from "#state/page/pieceSummary.ts";
import { encodeMarks } from "#state/page/pieceView.ts";
import type { Attempt } from "#state/progress/attempt.ts";
import type { Hands } from "#state/score/hand.ts";
import * as Step from "#state/score/step.ts";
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

/**
 * A Learn run of the left hand alone after striking the given keys, over a left-hand half note at step 0
 * while the right hand plays steps 1 and 2, then left-hand steps 3 and 4.
 */
function leftHandLearning(midis: readonly number[]): Model {
  const steps = [
    step(0, 0, [lasting(0.75, "LeftHand", 48), note("RightHand", 72)]),
    step(1, 0.25, [note("RightHand", 74)]),
    step(2, 0.5, [note("RightHand", 76)]),
    step(3, 0.75, [note("LeftHand", 50), note("RightHand", 77)]),
    step(4, 1, [note("LeftHand", 52)]),
  ];
  const learning = modelAfter(
    [
      actions.pieceScoreLoaded({
        steps,
        measures: [],
        firstMeasure: 1,
        lastMeasure: 2,
      }),
      actions.pieceStartPressed(),
    ],
    { ...Piece.init(piece), mode: "Learn", hands: "LeftOnly" },
  );
  return midis.reduce(
    (current, midi) =>
      Piece.onNoteOn(session, { kind: "Untimed" }, midi, current)[0],
    learning,
  );
}

function withOtherHand(playOtherHand: boolean): Session {
  return {
    ...session,
    data: {
      ...session.data,
      settings: { ...session.data.settings, playOtherHand },
    },
  };
}

/** How many runs of the right hand's notes the app plays when the user plays the first left-hand note. */
function otherHandSequencesAfterFirstNote(playOtherHand: boolean): number {
  return Piece.onNoteOn(
    withOtherHand(playOtherHand),
    { kind: "Untimed" },
    48,
    leftHandLearning([]),
  )[1].filter((effect) => effect.type === "playSequence").length;
}

/** The delayed actions the app sets off when the user plays the first left-hand note. */
function delaysAfterFirstNote(playOtherHand: boolean) {
  return Piece.onNoteOn(
    withOtherHand(playOtherHand),
    { kind: "Untimed" },
    48,
    leftHandLearning([]),
  )[1].filter((effect) => effect.type === "delay");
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

  describe("when the left hand alone plays a step and then rests while the right hand plays on", () => {
    it("keeps the cursor on the step just played", () => {
      expect(leftHandLearning([48]).cursor).toBe(0);
    });

    it("moves the cursor to the step the right hand reaches", () => {
      expect(
        modelAfter(
          [actions.pieceAccompanimentReached(1, 3)],
          leftHandLearning([48]),
        ).cursor,
      ).toBe(1);
    });

    it("leaves the cursor at the step the user has already played on to", () => {
      expect(
        modelAfter(
          [actions.pieceAccompanimentReached(2, 3)],
          leftHandLearning([48, 50]),
        ).cursor,
      ).toBe(4);
    });
  });

  describe("when the left hand alone plays a step", () => {
    it("plays the right hand along", () => {
      expect(otherHandSequencesAfterFirstNote(true)).toBe(1);
    });

    it("plays nothing when the other hand is turned off", () => {
      expect(otherHandSequencesAfterFirstNote(false)).toBe(0);
    });

    it("still moves the cursor along with the right hand when the other hand is turned off", () => {
      expect(delaysAfterFirstNote(false)).toEqual(delaysAfterFirstNote(true));
    });
  });

  describe("when the other hand is toggled from the More menu", () => {
    it("saves the settings with the other hand turned off", () => {
      expect(
        requestsAfter(
          [actions.pieceOtherHandToggled()],
          loaded(Piece.init),
        ).map((request) =>
          request.kind === "SaveSettings"
            ? request.settings.playOtherHand
            : undefined,
        ),
      ).toEqual([false]);
    });
  });

  describe("when the left hand alone plays a wrong key while the cursor stays with the right hand", () => {
    it("marks the key wrong at the step the left hand is waiting for", () => {
      expect(encodeMarks(leftHandLearning([48, 53]))).toEqual({
        correct: [],
        wrong: [],
        missed: [],
        earlier: [
          { index: 3, correct: [], wrong: [53], missed: [], practiced: [50] },
        ],
      });
    });
  });

  describe("when the left hand alone plays a wrong key at the step the cursor is at", () => {
    it("marks the key wrong at the cursor, on the left hand's notes only", () => {
      expect(encodeMarks(leftHandLearning([53]))).toEqual({
        correct: [],
        wrong: [53],
        missed: [],
        practiced: [48],
        earlier: [],
      });
    });
  });

  describe("when the left hand alone performs", () => {
    it("lets a wrong key mark only the left hand's notes at the cursor", () => {
      const performing = modelAfter(
        [actions.pieceStartPressed()],
        twoHanded("LeftOnly", "Perform"),
      );
      expect(
        encodeMarks(Piece.onPlaybackPosition(0, performing)),
      ).toMatchObject({ practiced: [48] });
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
  describe("when a run begun partway through a section of a library piece ends", () => {
    it("records the attempt as partial", () => {
      let current = modelAfter(
        [actions.pieceStartPressed()],
        atSecondMeasure("Learn"),
      );
      let requests: readonly Piece.AppRequest[] = [];
      for (const midi of range(64, 67))
        [current, , requests] = Piece.onNoteOn(
          session,
          { kind: "Untimed" },
          midi,
          current,
        );
      expect(
        requests.map((request) =>
          request.kind === "RecordAttempt"
            ? request.attempt.partialFrom
            : "none",
        ),
      ).toEqual([2]);
    });
  });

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

/** A recorded Learn run over the whole loaded score, with a wrong key in its second measure. */
const pastAttempt: Attempt = {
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
  partialFrom: undefined,
};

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

  describe("when the summary of a run with mistakes opens", () => {
    it("scrolls the first measure with mistakes into view beside it", () => {
      expect(learnedWithMistakes(loaded(Piece.init)).reveal?.measure).toBe(1);
    });
  });

  describe("when the summary of a Perform run opens", () => {
    it("moves focus to its main action", () => {
      const [playing] = Piece.update(session, actions.pieceStartPressed(), {
        ...loaded(Piece.init),
        mode: "Perform",
      });
      expect(Piece.onPlaybackEnded(session, playing)[1]).toContainEqual(
        focus(Piece.summaryMainActionId),
      );
    });
  });

  describe("when the summary is closed", () => {
    it("scrolls the first measure with mistakes into view", () => {
      expect(
        modelAfter(
          [actions.pieceSummaryDismissed()],
          learnedWithMistakes(loaded(Piece.init)),
        ).reveal?.measure,
      ).toBe(1);
    });

    it("asks again each time", () => {
      expect(
        modelAfter(
          [
            actions.pieceSummaryDismissed(),
            actions.pieceShowMistakesPressed(pastAttempt),
          ],
          learnedWithMistakes(loaded(Piece.init)),
        ).reveal?.serial,
      ).toBe(3);
    });
  });

  describe("when Escape is pressed on the summary", () => {
    it("closes it", () => {
      expect(
        isIdle(
          modelAfter(
            [actions.pieceShortcutPressed("Escape")],
            learnedWithMistakes(loaded(Piece.init)),
          ),
        ),
      ).toBe(true);
    });
  });

  describe("when a Learn run is stopped partway", () => {
    const stoppedEarly = () => {
      let current = modelAfter([actions.pieceStartPressed()], {
        ...loaded(Piece.init),
        mode: "Learn",
      });
      for (const midi of [50, 60, 61, 62, 63, 50])
        [current] = Piece.onNoteOn(session, { kind: "Untimed" }, midi, current);
      return modelAfter([actions.pieceShortcutPressed("Escape")], current);
    };

    it("shows the mistakes made so far", () => {
      expect(reviewedMeasures(stoppedEarly())).toBe("1:1,2:1");
    });

    it("shows no summary", () => {
      expect(isIdle(stoppedEarly())).toBe(true);
    });

    it("records nothing", () => {
      let current = modelAfter([actions.pieceStartPressed()], {
        ...loaded(Piece.init),
        mode: "Learn",
      });
      for (const midi of [50, 60, 61])
        [current] = Piece.onNoteOn(session, { kind: "Untimed" }, midi, current);
      expect(
        Piece.update(
          session,
          actions.pieceShortcutPressed("Escape"),
          current,
        )[2],
      ).toEqual([]);
    });
  });

  describe("when a Perform run is stopped partway", () => {
    it("counts no notes missed in the steps it never reached", () => {
      const [playing] = Piece.update(session, actions.pieceStartPressed(), {
        ...loaded(Piece.init),
        mode: "Perform",
      });
      expect(
        reviewedMeasures(
          modelAfter(
            [actions.pieceStopPressed()],
            Piece.onPlaybackPosition(2, playing),
          ),
        ),
      ).toBe("1:2");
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
    const attempt = pastAttempt;

    it("scrolls the first measure with mistakes into view", () => {
      expect(
        modelAfter(
          [actions.pieceShowMistakesPressed(attempt)],
          loaded(Piece.init),
        ).reveal?.measure,
      ).toBe(2);
    });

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

/** "Part B", measures 5–12 of the twelve-measure piece. */
const partB: Section.Section = {
  ...Section.wholePiece("piece", 5, 12),
  id: "B",
  name: "Part B",
};

const withPartB: Session = {
  ...session,
  data: { ...session.data, sections: [partB] },
};

/** A library piece of twelve measures of four steps, each with a note in both hands, with "Part B" selected. */
function twelveMeasures(): Model {
  const steps = range(0, 47).map((index) =>
    step(index, index * 0.25, [
      note("RightHand", 72 + (index % 4)),
      note("LeftHand", 48 + (index % 4)),
    ]),
  );
  return modelAfter12(
    [
      actions.pieceScoreLoaded({
        steps,
        measures: [],
        firstMeasure: 1,
        lastMeasure: 12,
      }),
      actions.pieceSectionSelected("B"),
    ],
    { ...Piece.init(piece), mode: "Perform", tempoPercent: 80 },
  );
}

function modelAfter12(actionsToSend: readonly AppAction[], model: Model) {
  return actionsToSend.reduce(
    (current, action) => Piece.update(withPartB, action, current)[0],
    model,
  );
}

/**
 * A Learn run from the cursor to the end of the active range that strikes each step's notes,
 * after a wrong key twice at each of the given step indices, near the left hand's note.
 */
function learnedWith(wrongSteps: readonly number[], model: Model): Model {
  return learnedWithKeys(
    new Map(wrongSteps.map((index) => [index, [40, 41]])),
    model,
  );
}

/** A Learn run from the cursor to the end of the active range that strikes each step's notes, after the given wrong keys at each step index. */
function learnedWithKeys(
  wrongKeys: ReadonlyMap<number, readonly number[]>,
  model: Model,
): Model {
  let current = modelAfter12([actions.pieceStartPressed()], {
    ...model,
    mode: "Learn",
  });
  const steps = current.score.kind === "Loaded" ? current.score.steps : [];
  for (
    let guard = 0;
    current.activity.kind === "Learning" && guard < 99;
    guard++
  ) {
    const at = steps[current.cursor];
    if (at === undefined) break;
    const wrong = wrongKeys.get(at.index) ?? [];
    for (const midi of [...wrong, ...Step.requiredMidis(current.hands, at)])
      [current] = Piece.onNoteOn(withPartB, { kind: "Untimed" }, midi, current);
  }
  return current;
}

/** "Part B" after a run with both hands whose left hand stumbled in measures 8 and 9. */
function stumbledInPartB(): Model {
  return learnedWith([28, 32], { ...twelveMeasures(), hands: "Both" });
}

const emptyReview: PieceReview.Review = {
  hands: "Both",
  tempoPercent: 100,
  steps: [],
  mistakes: [],
};

/** The trouble spot of "Part B" chosen for practice. */
function practicing(): Model {
  return modelAfter12([actions.pieceTroubleSpotChosen()], stumbledInPartB());
}

/**
 * A Learn run over "Part B" with both hands that strikes each step's notes until the cursor reaches the given step,
 * after three wrong keys near the left hand's note at that step.
 */
function stumbledAt(stepIndex: number): Model {
  let current = modelAfter12([actions.pieceStartPressed()], {
    ...twelveMeasures(),
    hands: "Both",
    mode: "Learn",
  });
  const steps = current.score.kind === "Loaded" ? current.score.steps : [];
  for (let guard = 0; current.cursor < stepIndex && guard < 99; guard++) {
    const at = steps[current.cursor];
    if (at === undefined) break;
    for (const midi of Step.requiredMidis(current.hands, at))
      [current] = Piece.onNoteOn(withPartB, { kind: "Untimed" }, midi, current);
  }
  for (const midi of [40, 41, 42])
    [current] = Piece.onNoteOn(withPartB, { kind: "Untimed" }, midi, current);
  return current;
}

describe("Piece.update when a Learn run stumbles", () => {
  it("offers the measures of the stumble with the measure before them", () => {
    const { activity } = stumbledAt(33);
    expect(
      activity.kind === "Learning"
        ? activity.stumbles.current?.offer.range
        : undefined,
    ).toEqual({ first: 8, last: 9 });
  });

  describe("when the user takes the offer", () => {
    const taken = () =>
      modelAfter12([actions.pieceStumbleChosen()], stumbledAt(33));

    it("starts a Learn run over the stumbled measures", () => {
      expect(taken().activity.kind).toBe("Learning");
    });

    it("places the cursor at the start of the stumbled measures", () => {
      expect(taken().cursor).toBe(28);
    });

    it("keeps the mistakes made so far within the stumbled measures marked", () => {
      expect(
        PieceReview.measureCounts(taken().review ?? emptyReview).map(
          ([measure]) => measure,
        ),
      ).toEqual([9]);
    });

    it("selects the stumble's measures", () => {
      expect(taken().temporaryRange).toEqual([8, 9]);
    });

    it("chooses the hand that stumbled", () => {
      expect(taken().hands).toBe("LeftOnly");
    });

    it("leads back to the section the run was over", () => {
      expect(taken().troubleSpot?.sectionId).toBe("B");
    });
  });
});

describe("Piece.update practicing a trouble spot", () => {
  describe("when a run over a section ends with mistakes in a few measures", () => {
    it("offers them with the measure before them", () => {
      expect(Piece.troubleSpotOffer(stumbledInPartB())?.range).toEqual({
        first: 7,
        last: 9,
      });
    });
  });

  describe("when a run over a temporary range ends", () => {
    it("offers no trouble spot", () => {
      expect(
        Piece.troubleSpotOffer(
          learnedWith(
            [28, 32],
            modelAfter12(
              [
                actions.pieceRangePickStarted(),
                actions.pieceMeasureTapped(1, undefined),
                actions.pieceMeasureTapped(12, undefined),
              ],
              twelveMeasures(),
            ),
          ),
        ),
      ).toBeUndefined();
    });
  });

  describe("when the offer is accepted", () => {
    it("selects the measures as a temporary range", () => {
      expect(practicing().temporaryRange).toEqual([7, 9]);
    });

    it("places the cursor at their start", () => {
      expect(practicing().cursor).toBe(24);
    });

    it("chooses Learn mode", () => {
      expect(practicing().mode).toBe("Learn");
    });

    it("chooses the hand that made the mistakes", () => {
      expect(practicing().hands).toBe("LeftOnly");
    });

    it("starts a Learn run", () => {
      expect(practicing().activity.kind).toBe("Learning");
    });

    it("keeps the mistakes within the measures marked", () => {
      expect(
        PieceReview.measureCounts(practicing().review ?? emptyReview).map(
          ([measure]) => measure,
        ),
      ).toEqual([8, 9]);
    });
  });

  describe("when the first key is played in the run over the trouble spot", () => {
    it("clears the mistakes", () => {
      expect(
        Piece.onNoteOn(withPartB, { kind: "Untimed" }, 48, practicing())[0]
          .review,
      ).toBeUndefined();
    });
  });

  describe("when the run over the trouble spot is stopped before the first key", () => {
    it("keeps the mistakes within the measures marked", () => {
      expect(
        PieceReview.measureCounts(
          modelAfter12([actions.pieceStopPressed()], practicing()).review ??
            emptyReview,
        ).map(([measure]) => measure),
      ).toEqual([8, 9]);
    });
  });

  describe("when the summary offers a trouble spot after an earlier stray mistake", () => {
    it("scrolls the trouble spot into view", () => {
      expect(
        learnedWithKeys(
          new Map([
            [20, [40]],
            [28, [40, 41]],
            [32, [40, 41]],
          ]),
          { ...twelveMeasures(), hands: "Both" },
        ).reveal?.measure,
      ).toBe(8);
    });
  });

  describe("when Space is pressed on a summary that offers the trouble spot first", () => {
    it("takes that offer", () => {
      expect(
        modelAfter12([actions.pieceShortcutPressed(" ")], stumbledInPartB())
          .temporaryRange,
      ).toEqual([7, 9]);
    });
  });

  describe("when a run over the trouble spot ends", () => {
    it("has played into the first step of the measure after it", () => {
      expect(learnedWith([], practicing()).lastRun?.attempt.stepsPlayed).toBe(
        13,
      );
    });

    it("is not recorded", () => {
      let current = modelAfter12([actions.pieceStartPressed()], practicing());
      let requests: readonly Piece.AppRequest[] = [];
      for (const midi of range(0, 12).map((index) => 48 + (index % 4)))
        [current, , requests] = Piece.onNoteOn(
          withPartB,
          { kind: "Untimed" },
          midi,
          current,
        );
      expect(requestKinds(requests)).toEqual([]);
    });
  });

  describe("when both hands are chosen from the summary", () => {
    it("chooses both hands", () => {
      expect(
        modelAfter12(
          [actions.pieceBothHandsPressed()],
          learnedWith([], practicing()),
        ).hands,
      ).toBe("Both");
    });

    it("keeps the trouble spot", () => {
      expect(
        modelAfter12(
          [actions.pieceBothHandsPressed()],
          learnedWith([], practicing()),
        ).temporaryRange,
      ).toEqual([7, 9]);
    });

    it("starts the run", () => {
      expect(
        modelAfter12(
          [actions.pieceBothHandsPressed()],
          learnedWith([], practicing()),
        ).activity.kind,
      ).toBe("Learning");
    });
  });

  describe("when they go back to the section", () => {
    const back = () =>
      modelAfter12(
        [actions.pieceBackToSectionPressed()],
        learnedWith([], practicing()),
      );

    it("selects the section again", () => {
      expect(back().selectedSectionId).toBe("B");
    });

    it("restores the mode of the run that found the trouble spot", () => {
      expect(back().mode).toBe("Learn");
    });

    it("restores the hands of the run that found the trouble spot", () => {
      expect(back().hands).toBe("Both");
    });

    it("restores the tempo of the run that found the trouble spot", () => {
      expect(back().tempoPercent).toBe(80);
    });

    it("places the cursor one measure before where the trouble spot's practice began", () => {
      expect(back().cursor).toBe(20);
    });

    it("starts the run", () => {
      expect(back().activity.kind).toBe("Learning");
    });

    it("runs to the end of the section", () => {
      expect(learnedWith([], back()).lastRun?.attempt.stepsPlayed).toBe(28);
    });
  });

  describe("when the run back in the section ends with mistakes in the measure it began in", () => {
    const ended = () =>
      learnedWith(
        [20, 24],
        modelAfter12(
          [actions.pieceBackToSectionPressed()],
          learnedWith([], practicing()),
        ),
      );

    it("does not count them toward a new trouble spot", () => {
      expect(Piece.troubleSpotOffer(ended())?.spot).toEqual({
        first: 7,
        last: 7,
      });
    });

    it("keeps them marked", () => {
      expect(reviewedMeasures(ended())).toBe("6:2,7:2");
    });
  });

  describe("when they go back to the section after changing the tempo while the summary was shown", () => {
    it("restores the tempo of the run that found the trouble spot", () => {
      expect(
        modelAfter12(
          [
            actions.pieceTempoChanged(50),
            actions.pieceTroubleSpotChosen(),
            actions.pieceBackToSectionPressed(),
          ],
          stumbledInPartB(),
        ).tempoPercent,
      ).toBe(80);
    });
  });

  describe("when they go back to the section after changing the tempo once the summary was closed", () => {
    it("restores the tempo of the run that found the trouble spot", () => {
      expect(
        modelAfter12(
          [
            actions.pieceSummaryDismissed(),
            actions.pieceTempoChanged(50),
            actions.pieceTroubleSpotChosen(),
            actions.pieceBackToSectionPressed(),
          ],
          stumbledInPartB(),
        ).tempoPercent,
      ).toBe(80);
    });
  });

  describe("when they go again after the run back in the section", () => {
    it("starts from the section's start", () => {
      expect(
        modelAfter12(
          [actions.pieceAgainPressed()],
          learnedWith(
            [],
            modelAfter12(
              [actions.pieceBackToSectionPressed()],
              learnedWith([], practicing()),
            ),
          ),
        ).cursor,
      ).toBe(16);
    });
  });

  describe("when they close the summary of the run back in the section", () => {
    it("places the cursor at the section's start", () => {
      expect(
        modelAfter12(
          [actions.pieceSummaryDismissed()],
          learnedWith(
            [],
            modelAfter12(
              [actions.pieceBackToSectionPressed()],
              learnedWith([], practicing()),
            ),
          ),
        ).cursor,
      ).toBe(16);
    });
  });

  describe("when they go back from a trouble spot at the start of the section", () => {
    it("places the cursor at the section's start", () => {
      expect(
        modelAfter12(
          [
            actions.pieceTroubleSpotChosen(),
            actions.pieceBackToSectionPressed(),
          ],
          learnedWith([16, 20], twelveMeasures()),
        ).cursor,
      ).toBe(16);
    });
  });

  describe("when the trouble spot is cleared", () => {
    const cleared = () =>
      modelAfter12(
        [
          actions.pieceModeChosen("Perform"),
          actions.pieceTempoChanged(50),
          actions.pieceTemporaryRangeCleared(),
        ],
        practicing(),
      );

    it("selects the section it was found in", () => {
      expect(cleared().selectedSectionId).toBe("B");
    });

    it("restores the mode of the run that found the trouble spot", () => {
      expect(cleared().mode).toBe("Learn");
    });

    it("restores the hands of the run that found the trouble spot", () => {
      expect(cleared().hands).toBe("Both");
    });

    it("restores the tempo of the run that found the trouble spot", () => {
      expect(cleared().tempoPercent).toBe(80);
    });

    it("keeps the mistakes of the run that found it marked", () => {
      expect(reviewedMeasures(cleared())).toBe(
        reviewedMeasures(stumbledInPartB()),
      );
    });

    it("still offers the trouble spot", () => {
      expect(Piece.troubleSpotOffer(cleared())?.range).toEqual({
        first: 7,
        last: 9,
      });
    });
  });

  describe("when past mistakes are shown during a trouble spot's practice", () => {
    it("restores the hands of the run that found the trouble spot", () => {
      expect(
        modelAfter12(
          [
            actions.pieceShowMistakesPressed({
              ...pastAttempt,
              sectionId: "B",
            }),
          ],
          practicing(),
        ).hands,
      ).toBe("Both");
    });
  });

  describe("when the trouble spot is saved as a section", () => {
    it("keeps the hands chosen for it", () => {
      expect(
        modelAfter12(
          [
            actions.pieceSaveTemporaryPressed(),
            actions.pieceSectionFormSubmitted(),
          ],
          practicing(),
        ).hands,
      ).toBe("LeftOnly");
    });
  });

  describe("when another section is selected", () => {
    it("ends the trouble spot's practice", () => {
      expect(
        modelAfter12([actions.pieceSectionSelected(undefined)], practicing())
          .troubleSpot,
      ).toBeUndefined();
    });

    it("restores the hands of the run that found the trouble spot", () => {
      expect(
        modelAfter12([actions.pieceSectionSelected(undefined)], practicing())
          .hands,
      ).toBe("Both");
    });
  });
});

/** The trouble spot of a run over "Part B" whose left hand stumbled in measures 8 to 10, measures 7–10, chosen for practice. */
function practicingLarger(): Model {
  return modelAfter12(
    [actions.pieceTroubleSpotChosen()],
    learnedWith([28, 32, 36], { ...twelveMeasures(), hands: "Both" }),
  );
}

/** The larger trouble spot after a run over it at 60% whose left hand stumbled in measure 9. */
function stumbledInLarger(): Model {
  return learnedWith(
    [32],
    modelAfter12(
      [actions.pieceStopPressed(), actions.pieceTempoChanged(60)],
      practicingLarger(),
    ),
  );
}

/** The smaller trouble spot found within the larger one, measures 8–9, chosen for practice. */
function practicingSmaller(): Model {
  return modelAfter12([actions.pieceTroubleSpotChosen()], stumbledInLarger());
}

/** The run back in the larger trouble spot after mastering the smaller one. */
function backInLarger(): Model {
  return modelAfter12(
    [actions.pieceBackToSectionPressed()],
    learnedWith([], practicingSmaller()),
  );
}

describe("Piece.update practicing a trouble spot within a trouble spot", () => {
  describe("when a run over a trouble spot ends with mistakes in one measure of it", () => {
    it("offers that measure with the measure before it", () => {
      expect(Piece.troubleSpotOffer(stumbledInLarger())?.range).toEqual({
        first: 8,
        last: 9,
      });
    });

    it("offers it as the summary's main action when the run scored below Gold", () => {
      const model = stumbledInLarger();
      expect(
        model.lastRun === undefined
          ? undefined
          : PieceSummary.summaryActions(withPartB, model, model.lastRun)[0],
      ).toEqual({
        kind: "PracticeTroubleSpot",
        range: { first: 8, last: 9 },
        hand: undefined,
      });
    });
  });

  describe("when a Learn run over a trouble spot stumbles", () => {
    it("offers the measures of the stumble with the measure before them", () => {
      let current = modelAfter12(
        [actions.pieceStopPressed(), actions.pieceStartPressed()],
        practicingLarger(),
      );
      for (const midi of [48, 49, 50, 51, 48, 49, 50, 51, 40, 41, 42])
        [current] = Piece.onNoteOn(
          withPartB,
          { kind: "Untimed" },
          midi,
          current,
        );
      expect(
        current.activity.kind === "Learning"
          ? current.activity.stumbles.current?.offer.range
          : undefined,
      ).toEqual({ first: 8, last: 9 });
    });
  });

  describe("when a Learn run over a trouble spot stumbles in its lead-in measure", () => {
    it("offers nothing", () => {
      let current = modelAfter12(
        [actions.pieceStopPressed(), actions.pieceStartPressed()],
        practicingLarger(),
      );
      for (const midi of [40, 41, 42])
        [current] = Piece.onNoteOn(
          withPartB,
          { kind: "Untimed" },
          midi,
          current,
        );
      expect(
        current.activity.kind === "Learning"
          ? current.activity.stumbles.current
          : "not learning",
      ).toBeUndefined();
    });
  });

  describe("when a run over a trouble spot ends with mistakes only in its lead-in measure", () => {
    it("offers no smaller trouble spot", () => {
      expect(
        Piece.troubleSpotOffer(
          learnedWith(
            [24, 25],
            modelAfter12([actions.pieceStopPressed()], practicingLarger()),
          ),
        ),
      ).toBeUndefined();
    });
  });

  describe("when the smaller trouble spot is accepted", () => {
    it("selects its measures", () => {
      expect(practicingSmaller().temporaryRange).toEqual([8, 9]);
    });

    it("keeps the larger trouble spot to go back to", () => {
      expect(practicingSmaller().troubleSpot?.outer?.range).toEqual({
        first: 7,
        last: 10,
      });
    });

    it("keeps the section the first trouble spot was found in", () => {
      expect(practicingSmaller().troubleSpot?.sectionId).toBe("B");
    });

    it("keeps the tempo of the run over the larger trouble spot", () => {
      expect(practicingSmaller().tempoPercent).toBe(60);
    });
  });

  describe("when a run over a one-measure trouble spot and its lead-in ends with mistakes in it", () => {
    it("offers no smaller trouble spot", () => {
      expect(
        Piece.troubleSpotOffer(learnedWith([32], practicingSmaller())),
      ).toBeUndefined();
    });
  });

  describe("when a run over the smaller trouble spot with both hands scores Gold", () => {
    it("offers to go back to the larger one as the main action", () => {
      const model = learnedWith(
        [],
        modelAfter12([actions.pieceHandsChosen("Both")], practicingSmaller()),
      );
      expect(
        model.lastRun === undefined
          ? undefined
          : PieceSummary.summaryActions(withPartB, model, model.lastRun)[0],
      ).toEqual({ kind: "BackToSection", name: "measures 7–10" });
    });
  });

  describe("when they go back to the larger trouble spot", () => {
    it("selects it again", () => {
      expect(backInLarger().temporaryRange).toEqual([7, 10]);
    });

    it("practices it again", () => {
      expect(backInLarger().troubleSpot?.range).toEqual({ first: 7, last: 10 });
    });

    it("restores the hands of the run that found the smaller trouble spot", () => {
      expect(backInLarger().hands).toBe("LeftOnly");
    });

    it("restores the tempo of the run that found the smaller trouble spot", () => {
      expect(
        modelAfter12(
          [actions.pieceTempoChanged(40), actions.pieceBackToSectionPressed()],
          learnedWith([], practicingSmaller()),
        ).tempoPercent,
      ).toBe(60);
    });

    it("places the cursor at the larger trouble spot's start when the smaller one's practice began one measure after it", () => {
      expect(backInLarger().cursor).toBe(24);
    });

    it("starts a Learn run", () => {
      expect(backInLarger().activity.kind).toBe("Learning");
    });

    it("runs to the end of the larger trouble spot and into the measure after it", () => {
      expect(learnedWith([], backInLarger()).lastRun?.attempt.stepsPlayed).toBe(
        17,
      );
    });
  });

  describe("when the run back in the larger trouble spot ends at Gold", () => {
    it("offers to go again as the main action", () => {
      const model = learnedWith([], backInLarger());
      expect(
        model.lastRun === undefined
          ? undefined
          : PieceSummary.summaryActions(withPartB, model, model.lastRun)[0],
      ).toEqual({ kind: "Again" });
    });
  });

  describe("when they go again after the run back in the larger trouble spot", () => {
    it("starts from the larger trouble spot's start", () => {
      expect(
        modelAfter12(
          [actions.pieceAgainPressed()],
          learnedWith([], backInLarger()),
        ).cursor,
      ).toBe(24);
    });
  });

  describe("when Space is pressed on the summary of the run back in the larger trouble spot", () => {
    it("starts from the larger trouble spot's start", () => {
      expect(
        modelAfter12(
          [actions.pieceShortcutPressed(" ")],
          learnedWith([], backInLarger()),
        ).cursor,
      ).toBe(24);
    });
  });

  describe("when the smaller trouble spot is cleared", () => {
    const cleared = () =>
      modelAfter12(
        [actions.pieceTempoChanged(40), actions.pieceTemporaryRangeCleared()],
        practicingSmaller(),
      );

    it("selects the larger trouble spot", () => {
      expect(cleared().temporaryRange).toEqual([7, 10]);
    });

    it("practices the larger trouble spot", () => {
      expect(cleared().troubleSpot?.range).toEqual({ first: 7, last: 10 });
    });

    it("restores the tempo of the run that found the smaller trouble spot", () => {
      expect(cleared().tempoPercent).toBe(60);
    });

    it("does not start a run", () => {
      expect(cleared().activity.kind).toBe("Idle");
    });

    it("still offers the smaller trouble spot", () => {
      expect(Piece.troubleSpotOffer(cleared())?.range).toEqual({
        first: 8,
        last: 9,
      });
    });
  });

  describe("when another section is selected while practicing the smaller trouble spot", () => {
    const left = () =>
      modelAfter12(
        [actions.pieceSectionSelected(undefined)],
        practicingSmaller(),
      );

    it("ends the practice of every trouble spot", () => {
      expect(left().troubleSpot).toBeUndefined();
    });

    it("restores the hands of the run over the section that found the first trouble spot", () => {
      expect(left().hands).toBe("Both");
    });

    it("restores the tempo of the run over the section that found the first trouble spot", () => {
      expect(left().tempoPercent).toBe(80);
    });
  });

  describe("when the section the first trouble spot was found in is deleted", () => {
    it("makes the larger trouble spot lead back to the whole piece", () => {
      expect(
        modelAfter12(
          [actions.pieceDeleteSectionConfirmed("B")],
          practicingSmaller(),
        ).troubleSpot?.outer?.sectionId,
      ).toBeUndefined();
    });
  });
});
