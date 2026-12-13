/**
 * The state and behaviour of the score view: the three modes (listening, learning, and performing), sections, and the cursor.
 * The rendering lives in `Page.PieceView`.
 */
import { clamp, stringToInt } from "#core/basics.ts";
import { unique } from "#core/list.ts";
import { err, ok, type Result } from "#core/result.ts";
import type { Posix } from "#core/time.ts";
import { ActionType } from "#state/app/actionType.ts";
import { type AppAction, actions } from "#state/app/appAction.ts";
import { delay, type Effect, focus } from "#state/app/effect.ts";
import { type PageUpdate, pageUpdated } from "#state/app/pageUpdate.ts";
import * as SoundEffect from "#state/effects/soundEffects.ts";
import type { Piece } from "#state/library/piece.ts";
import * as Section from "#state/library/section.ts";
import * as SectionOutline from "#state/library/sectionOutline.ts";
import * as NoteColors from "#state/noteColors.ts";
import * as PieceAccompaniment from "#state/page/pieceAccompaniment.ts";
import * as PieceKeys from "#state/page/pieceKeys.ts";
import { draggedRange } from "#state/page/pieceMeasureDrag.ts";
import * as PiecePlay from "#state/page/piecePlay.ts";
import type { Review } from "#state/page/pieceReview.ts";
import * as PieceReview from "#state/page/pieceReview.ts";
import type { CursorPlace, Target } from "#state/page/pieceSectionOffer.ts";
import * as PieceStumble from "#state/page/pieceStumble.ts";
import * as PieceSummary from "#state/page/pieceSummary.ts";
import * as PieceTroubleSpot from "#state/page/pieceTroubleSpot.ts";
import * as PieceTroubleSpotLeadIn from "#state/page/pieceTroubleSpotLeadIn.ts";
import * as SectionSuggestions from "#state/page/sectionSuggestions.ts";
import type * as PlayEngine from "#state/play/engine.ts";
import * as Timing from "#state/play/timing.ts";
import * as Engine from "#state/practice/engine.ts";
import * as Attempt from "#state/progress/attempt.ts";
import * as Score from "#state/progress/score.ts";
import * as Hand from "#state/score/hand.ts";
import * as Key from "#state/score/key.ts";
import * as KeySignature from "#state/score/keySignature.ts";
import type { Measure } from "#state/score/measure.ts";
import * as NoteColoring from "#state/score/noteColoring.ts";
import * as Schedule from "#state/score/schedule.ts";
import * as Step from "#state/score/step.ts";
import * as Session from "#state/session.ts";
import type { Settings } from "#state/settings.ts";

/** How long, in milliseconds, without any key pressed before practice hints are put away. */
const hintIdleMillis = 5000;

type Range = readonly [number, number];

export type Model = Readonly<{
  piece: Piece;
  origin: Origin;
  score: ScoreState;
  keys: PieceKeys.WorkedOutKeys;
  openMenu: Menu;
  keyPickerOpen: boolean;
  mode: Mode;
  cursor: number;
  runStart: number;
  zoomPercent: number;
  hands: Hand.Hands;
  tempoPercent: number;
  loop: boolean;
  metronome: boolean;
  selectedSectionId: string | undefined;
  temporaryRange: Range | undefined;
  rangePick: RangePick;
  sectionOffer: SectionOffer | undefined;
  activity: Activity;
  sectionForm: SectionForm | undefined;
  suggestions: SuggestionList;
  detailsSectionId: string | undefined;
  confirmingDelete: string | undefined;
  keyboardShown: boolean;
  correctMidis: readonly number[];
  wrongMidi: number | undefined;
  cursorBox: CursorBox | undefined;
  lastRun: LastRun | undefined;
  review: Review | undefined;
  troubleSpot: TroubleSpotPractice | undefined;
  reveal: Reveal | undefined;
  restartAt: number | undefined;
}>;

/** The id of the summary's main action, which takes focus when the summary opens. */
export const summaryMainActionId = "summary-main-action";

/** A request to scroll a measure into view. Each request has a new serial number, so that asking again for the same measure scrolls again. */
export type Reveal = Readonly<{ measure: number; serial: number }>;

/**
 * A trouble spot being practiced as the temporary range, with the run that found it and that run's mistakes, which clearing the spot shows again.
 * A spot found in a run over a larger trouble spot holds that larger spot's practice as `outer`, and the section of the outermost one.
 */
export type TroubleSpotPractice = PieceTroubleSpot.Practice<Mode> &
  Readonly<{ review: Review; outer: TroubleSpotPractice | undefined }>;

/**
 * The latest Learn or Perform run, as it is recorded, and the best score with the same hands before it.
 * A run over a temporary range has an empty section id.
 */
export type LastRun = Readonly<{
  attempt: Attempt.Attempt;
  previousBest: Score.Score | undefined;
}>;

/** The three ways of working with the score. One of them is always current, even while nothing runs. */
export type Mode = "Listen" | "Learn" | "Perform";

export function modeLabel(mode: Mode): string {
  switch (mode) {
    case "Listen":
      return "Listen";
    case "Learn":
      return "Learn";
    case "Perform":
      return "Perform";
  }
}

/** The menu or popover that is open, if any. Only one is open at a time. */
export type Menu =
  | "NoMenu"
  | "ModeMenu"
  | "MoreMenu"
  | "SectionMenu"
  | "FactsMenu";

/** The id of the element holding a menu and the button that opens it, so that a tap outside it can close the menu. */
export function menuElementId(menu: Menu): string {
  switch (menu) {
    case "NoMenu":
      return "";
    case "ModeMenu":
      return "mode-menu";
    case "MoreMenu":
      return "more-menu";
    case "SectionMenu":
      return "section-menu";
    case "FactsMenu":
      return "piece-facts";
  }
}

/** The offer to switch sections after a tap on a measure outside the active range, with where that measure is drawn. */
export type SectionOffer = Readonly<{
  measure: number;
  box: MeasureBox | undefined;
}>;

/** Where a measure is drawn, in pixels from the top left of the score. */
export type MeasureBox = Readonly<{
  left: number;
  top: number;
  width: number;
  height: number;
}>;

/** Where the cursor is drawn, in pixels from the top left of the score. */
export type CursorBox = Readonly<{
  left: number;
  top: number;
  bottom: number;
}>;

/** Whether the piece is in the library, or was generated by the app, such as a scale's score, and is never stored. */
export type Origin = "FromLibrary" | "Generated";

export type ScoreState =
  | Readonly<{ kind: "Loading" }>
  | Readonly<{ kind: "Failed"; value: string }>
  | Readonly<{ kind: "Loaded" } & ScoreInfo>;

export type ScoreInfo = Readonly<{
  steps: readonly Step.Step[];
  measures: readonly Measure[];
  firstMeasure: number;
  lastMeasure: number;
}>;

/** The suggested sections, which are kept only while the piece is open: not asked for yet, none found, or those still listed. */
export type SuggestionList =
  | Readonly<{ kind: "NotSuggested" }>
  | Readonly<{ kind: "NoneFound" }>
  | Readonly<{
      kind: "Listed";
      value: readonly SectionSuggestions.Suggested[];
    }>;

export type RangePick =
  | Readonly<{ kind: "NotPicking" }>
  | Readonly<{ kind: "PickingStart" }>
  | Readonly<{ kind: "PickingEnd"; value: number }>
  | Readonly<{
      kind: "Dividing";
      range: Range;
      divisions: readonly number[];
    }>;

export type Activity =
  | Readonly<{ kind: "Idle" }>
  | Readonly<{ kind: "Listening" }>
  | Readonly<{ kind: "ListenPaused" }>
  | Readonly<{ kind: "Learning" } & Practice>
  | Readonly<{
      kind: "LearnSummary";
      summary: Engine.Summary;
      durationMs: number;
    }>
  | Readonly<{ kind: "Performing" } & PiecePlay.Run>
  | Readonly<{
      kind: "PerformSummary";
      summary: PlayEngine.Summary;
      durationMs: number;
    }>;

/** A Learn run under way. `stumbles` watches it for a stumble to offer to practice at once. */
export type Practice = Readonly<{
  engine: Engine.Engine;
  startedAt: Posix;
  keyPresses: number;
  stumbles: PieceStumble.Watch;
}>;

/**
 * The form for naming a new section or changing an existing one, which it holds in `editing`.
 * A section made from a suggestion holds the suggestion's position in `suggestion`, so that the suggestion is removed once the section is saved.
 */
export type SectionForm = Readonly<{
  editing: Section.Section | undefined;
  suggestion: number | undefined;
  name: string;
  start: string;
  end: string;
  chosenKey: Key.ChosenKey | undefined;
  error: string | undefined;
}>;

/** What a section or attempt is built from before the app gives it an id. */
type WithoutId<T extends { id: string }> = Omit<T, "id">;

/** Builds an attempt over a section, given the section's id. */
type AttemptBuilder = (sectionId: string) => WithoutId<Attempt.Attempt>;

/**
 * What the piece page asks of the app: to store attempts, sections, and the piece, to sound the on-screen keys,
 * to remember the mode, to save the note color settings, and to report a run through the whole piece.
 * The app gives the attempts and new sections their ids.
 */
export type AppRequest =
  | {
      readonly kind: "RecordAttempt";
      readonly attempt: WithoutId<Attempt.Attempt>;
    }
  | {
      readonly kind: "CreateSection";
      readonly section: WithoutId<Section.Section>;
    }
  | {
      readonly kind: "CreateSections";
      readonly sections: readonly WithoutId<Section.Section>[];
    }
  | { readonly kind: "UpdateSection"; readonly section: Section.Section }
  | { readonly kind: "UpdatePiece"; readonly piece: Piece }
  | { readonly kind: "DeleteSection"; readonly sectionId: string }
  | { readonly kind: "KeyPressed"; readonly midi: number }
  | { readonly kind: "KeyReleased"; readonly midi: number }
  | { readonly kind: "ModeRemembered"; readonly mode: Mode }
  | { readonly kind: "SaveSettings"; readonly settings: Settings }
  | {
      readonly kind: "WholeRunFinished";
      readonly attempt: WithoutId<Attempt.Attempt>;
    };

type Next = PageUpdate<Model, AppRequest>;

export function init(piece: Piece): Model {
  return {
    piece,
    origin: "FromLibrary",
    score: { kind: "Loading" },
    keys: PieceKeys.empty,
    openMenu: "NoMenu",
    keyPickerOpen: false,
    mode: "Listen",
    cursor: 0,
    runStart: 0,
    zoomPercent: 100,
    hands: "Both",
    tempoPercent: 100,
    loop: false,
    metronome: false,
    selectedSectionId: undefined,
    temporaryRange: undefined,
    rangePick: { kind: "NotPicking" },
    sectionOffer: undefined,
    activity: { kind: "Idle" },
    sectionForm: undefined,
    suggestions: { kind: "NotSuggested" },
    detailsSectionId: undefined,
    confirmingDelete: undefined,
    keyboardShown: false,
    correctMidis: [],
    wrongMidi: undefined,
    cursorBox: undefined,
    lastRun: undefined,
    review: undefined,
    troubleSpot: undefined,
    reveal: undefined,
    restartAt: undefined,
  };
}

/** Opens a piece the app generated. Its sections and attempts are not stored, but a run through the whole piece is still reported. */
export function initGenerated(piece: Piece): Model {
  return { ...init(piece), origin: "Generated" };
}

/** Makes the given mode current, such as the one last used on another piece. */
export function withMode(mode: Mode, model: Model): Model {
  return { ...model, mode };
}

export function subscriptions(model: Model) {
  return [
    { type: "anyKeyDown", actionType: ActionType.PIECE_KEY_DOWN },
    ...outsideSubscriptions(model),
  ] as const;
}

function outsideSubscriptions(model: Model) {
  if (model.openMenu !== "NoMenu")
    return [
      {
        type: "mouseDownOutside",
        elementId: menuElementId(model.openMenu),
        action: actions.pieceMenuClosed(),
      },
    ] as const;
  if (model.sectionOffer !== undefined)
    return [
      {
        type: "mouseDownOutside",
        elementId: "section-offer",
        action: actions.pieceSectionOfferDismissed(),
      },
    ] as const;
  return [] as const;
}

/** Tells whether a key press is one of the shortcuts: the keys that act as shortcuts, unless the user is typing in a field, or pressing Space on a button or link, which it activates. */
function isShortcut(key: string, targetTagName: string | undefined): boolean {
  return (
    [" ", "Escape", "1", "2", "3"].includes(key) &&
    !(
      targetTagName !== undefined && ignoredTargets(key).includes(targetTagName)
    )
  );
}

// RANGE AND STEPS

/**
 * The measures that listening and practicing cover: a temporary range, the selected section,
 * or the whole piece.
 */
export function activeRange(
  session: Session.Session,
  model: Model,
): Range | undefined {
  const { score } = model;
  if (score.kind !== "Loaded") return undefined;
  if (model.temporaryRange !== undefined) return model.temporaryRange;
  const section = selectedSection(session, model);
  return section === undefined
    ? [score.firstMeasure, score.lastMeasure]
    : [section.startMeasure, section.endMeasure];
}

/** The measures to highlight on the score: the section being divided, or else the active range. */
export function shownRange(
  session: Session.Session,
  model: Model,
): Range | undefined {
  return model.rangePick.kind === "Dividing"
    ? model.rangePick.range
    : activeRange(session, model);
}

/**
 * The id progress is recorded against: a saved section's id, or the piece's own id for the whole piece.
 * A temporary range has no id, so nothing is recorded for it.
 */
export function activeSectionId(model: Model): string | undefined {
  return model.temporaryRange !== undefined
    ? undefined
    : (model.selectedSectionId ?? model.piece.id);
}

/** The steps of the active range, played once. A run over a trouble spot also takes the first step after it. */
function activeSteps(
  session: Session.Session,
  model: Model,
): readonly Step.Step[] {
  const range = activeRange(session, model);
  if (model.score.kind !== "Loaded" || range === undefined) return [];
  const steps = Step.inSectionOnce(range[0], range[1], model.score.steps);
  return model.troubleSpot === undefined
    ? steps
    : PieceTroubleSpot.withFollowingStep(model.hands, steps, model.score.steps);
}

function rangeStartIndex(session: Session.Session, model: Model): number {
  return activeSteps(session, model)[0]?.index ?? 0;
}

function firstStepOfMeasure(
  measure: number,
  steps: readonly Step.Step[],
): Step.Step | undefined {
  return steps.find((step) => step.measureNumber === measure);
}

// KEYS

/** The key shown for the piece: the user's choice, if any, or else the key the app worked out. */
export function pieceKey(model: Model): Key.Key | undefined {
  return Key.shown(model.piece.chosenKey, PieceKeys.ofPiece(model.keys));
}

/** Saves a change to the note color settings made from the More menu. */
function noteColorsChanged(
  session: Session.Session,
  model: Model,
  change: (noteColors: NoteColors.NoteColors) => NoteColors.NoteColors,
): Next {
  const { settings } = session.data;
  return pageUpdated(
    model,
    [],
    [
      {
        kind: "SaveSettings",
        settings: { ...settings, noteColors: change(settings.noteColors) },
      },
    ],
  );
}

/** Saves the other hand turned on or off from the More menu. */
function otherHandToggled(session: Session.Session, model: Model): Next {
  const { settings } = session.data;
  return pageUpdated(
    model,
    [],
    [
      {
        kind: "SaveSettings",
        settings: { ...settings, playOtherHand: !settings.playOtherHand },
      },
    ],
  );
}

/** The colors the piece's notes are drawn in, counted from the piece's key, or undefined when note colors are off. */
export function noteColoring(
  noteColors: NoteColors.NoteColors,
  model: Model,
): NoteColoring.NoteColoring | undefined {
  const coloring = NoteColors.coloringToDraw(noteColors);
  if (coloring === undefined) return undefined;
  const firstSignature =
    model.score.kind === "Loaded"
      ? (model.score.steps[0]?.keySignature ?? KeySignature.none)
      : KeySignature.none;
  return NoteColoring.forPiece(coloring, pieceKey(model), firstSignature);
}

/** The key the app works out for an inclusive range of measures. */
export function rangeKey(model: Model, range: Range): Key.Key | undefined {
  return model.score.kind === "Loaded"
    ? PieceKeys.ofRange(model.score.steps, range, model.keys)
    : undefined;
}

/**
 * What the user chose as a section's key, if anything, and the key the app worked out for it.
 * The section covering the whole piece has the piece's key.
 */
export function sectionKeySources(
  model: Model,
  section: Section.Section,
): readonly [Key.ChosenKey | undefined, Key.Key | undefined] {
  return section.id === model.piece.id
    ? [model.piece.chosenKey, PieceKeys.ofPiece(model.keys)]
    : [
        section.chosenKey,
        rangeKey(model, [section.startMeasure, section.endMeasure]),
      ];
}

/**
 * What the user chose as the key of what listening and practicing cover, if anything, and the key the app
 * worked out for it. What they cover is a temporary range, the selected section, or the whole piece.
 */
export function activeKeySources(
  session: Session.Session,
  model: Model,
): readonly [Key.ChosenKey | undefined, Key.Key | undefined] {
  if (model.temporaryRange !== undefined)
    return [undefined, rangeKey(model, model.temporaryRange)];
  const section = selectedSection(session, model);
  return section === undefined
    ? [model.piece.chosenKey, PieceKeys.ofPiece(model.keys)]
    : sectionKeySources(model, section);
}

/** The piece's sections as an outline under the whole piece, once the score has loaded. */
export function outline(
  session: Session.Session,
  model: Model,
): SectionOutline.Outline | undefined {
  return model.score.kind === "Loaded"
    ? SectionOutline.build(
        Section.wholePiece(
          model.piece.id,
          model.score.firstMeasure,
          model.score.lastMeasure,
        ),
        Session.sectionsForPiece(model.piece.id, session),
      )
    : undefined;
}

export function selectedSection(
  session: Session.Session,
  model: Model,
): Section.Section | undefined {
  return model.selectedSectionId === undefined
    ? undefined
    : Session.sectionsForPiece(model.piece.id, session).find(
        (section) => section.id === model.selectedSectionId,
      );
}

function rememberKeys(ranges: readonly Range[], model: Model): Model {
  return model.score.kind === "Loaded"
    ? {
        ...model,
        keys: PieceKeys.remember(model.score.steps, ranges, model.keys),
      }
    : model;
}

// UPDATE

export function update(
  session: Session.Session,
  action: AppAction,
  model: Model,
): Next {
  return keepRequestsFor(model.origin, respond(session, action, model));
}

/** Drops the requests that would store something when the piece is generated, since nothing done with a generated piece is stored. */
function keepRequestsFor(
  origin: Origin,
  [model, effects, requests]: Next,
): Next {
  return origin === "FromLibrary"
    ? [model, effects, requests]
    : [model, effects, requests.filter((request) => !isStoring(request))];
}

const storingKinds: ReadonlySet<string> = new Set([
  "RecordAttempt",
  "CreateSection",
  "CreateSections",
  "UpdateSection",
  "UpdatePiece",
  "DeleteSection",
] satisfies AppRequest["kind"][]);

function isStoring(request: AppRequest): boolean {
  return storingKinds.has(request.kind);
}

function respond(
  session: Session.Session,
  action: AppAction,
  model: Model,
): Next {
  switch (action.type) {
    case ActionType.PIECE_SCORE_LOADED: {
      const ranges = Session.sectionsForPiece(model.piece.id, session).map(
        (section) => [section.startMeasure, section.endMeasure] as const,
      );
      const loaded: Model = {
        ...model,
        score: { kind: "Loaded", ...action.info },
        keys: PieceKeys.workOut(action.info.steps, ranges),
      };
      return pageUpdated({
        ...loaded,
        cursor: rangeStartIndex(session, loaded),
        runStart: rangeStartIndex(session, loaded),
      });
    }
    case ActionType.PIECE_SCORE_FAILED:
      return pageUpdated({
        ...model,
        score: { kind: "Failed", value: action.reason },
      });
    case ActionType.PIECE_MEASURE_TAPPED:
      return measureTapped(session, action.measure, action.box, model);
    case ActionType.PIECE_MEASURE_DRAG_STARTED:
      return isDividing(model)
        ? pageUpdated(model)
        : stop(closeMenu({ ...model, sectionOffer: undefined }));
    case ActionType.PIECE_MEASURES_DRAGGED:
      return isDividing(model)
        ? pageUpdated(model)
        : selectTemporaryRange(
            session,
            draggedRange(action.pressed, action.reached),
            model,
          );
    case ActionType.PIECE_ZOOM_CHANGED:
      return pageUpdated({
        ...model,
        zoomPercent: clamp(40, 200, action.zoom),
      });
    case ActionType.PIECE_HANDS_CHOSEN:
      return restartForHands(session, { ...model, hands: action.hands });
    case ActionType.PIECE_TEMPO_CHANGED:
      return restartSounds(session, {
        ...model,
        tempoPercent: clamp(20, 150, action.tempo),
      });
    case ActionType.PIECE_LOOP_TOGGLED:
      return restartIfListening(session, { ...model, loop: !model.loop });
    case ActionType.PIECE_METRONOME_TOGGLED:
      return restartSounds(session, { ...model, metronome: !model.metronome });
    case ActionType.PIECE_MENU_TOGGLED:
      return model.openMenu === action.menu
        ? pageUpdated(closeMenu(model))
        : pageUpdated({
            ...model,
            openMenu: action.menu,
            detailsSectionId: undefined,
            confirmingDelete: undefined,
            sectionOffer: undefined,
          });
    case ActionType.PIECE_MENU_OPENED:
      return pageUpdated({ ...model, openMenu: action.menu });
    case ActionType.PIECE_MENU_LEFT:
      return model.openMenu === action.menu
        ? pageUpdated(closeMenu(model))
        : pageUpdated(model);
    case ActionType.PIECE_MENU_CLOSED:
      return pageUpdated(closeMenu(model));
    case ActionType.PIECE_DIVIDE_PRESSED:
      return pageUpdated(
        closeMenu({
          ...model,
          rangePick: {
            kind: "Dividing",
            range: [action.section.startMeasure, action.section.endMeasure],
            divisions: [],
          },
          sectionOffer: undefined,
        }),
      );
    case ActionType.PIECE_DIVISION_FINISHED:
      return finishDivision(session, model);
    case ActionType.PIECE_SECTION_SELECTED:
      return selectRange(
        session,
        closeMenu({
          ...model,
          selectedSectionId: action.sectionId,
          temporaryRange: undefined,
          rangePick: { kind: "NotPicking" },
          sectionOffer: undefined,
        }),
      );
    case ActionType.PIECE_OFFERED_SECTION_CHOSEN:
      return chooseOfferedSection(session, action, model);
    case ActionType.PIECE_SECTION_OFFER_DISMISSED:
      return pageUpdated({ ...model, sectionOffer: undefined });
    case ActionType.PIECE_RANGE_PICK_STARTED:
      return pageUpdated(
        closeMenu({
          ...model,
          rangePick: { kind: "PickingStart" },
          sectionOffer: undefined,
        }),
      );
    case ActionType.PIECE_RANGE_PICK_CANCELLED:
      return pageUpdated({ ...model, rangePick: { kind: "NotPicking" } });
    case ActionType.PIECE_TEMPORARY_RANGE_CLEARED:
      return clearTemporaryRange(session, model);
    case ActionType.PIECE_SAVE_TEMPORARY_PRESSED:
      return pageUpdated({
        ...model,
        openMenu: "SectionMenu",
        detailsSectionId: undefined,
        sectionForm:
          model.temporaryRange === undefined
            ? undefined
            : emptyForm(model.temporaryRange[0], model.temporaryRange[1]),
      });
    case ActionType.PIECE_NEW_SECTION_PRESSED: {
      const range = activeRange(session, model);
      return pageUpdated({
        ...model,
        detailsSectionId: undefined,
        sectionForm:
          range === undefined ? undefined : emptyForm(range[0], range[1]),
      });
    }
    case ActionType.PIECE_EDIT_SECTION_PRESSED:
      return pageUpdated({
        ...model,
        detailsSectionId: undefined,
        sectionForm: {
          editing: action.section,
          suggestion: undefined,
          name: action.section.name,
          start: String(action.section.startMeasure),
          end: String(action.section.endMeasure),
          chosenKey: action.section.chosenKey,
          error: undefined,
        },
      });
    case ActionType.PIECE_SECTION_FORM_CHANGED:
      return pageUpdated({ ...model, sectionForm: action.form });
    case ActionType.PIECE_SECTION_FORM_SUBMITTED:
      return submitSectionForm(session, model);
    case ActionType.PIECE_SECTION_FORM_CANCELLED:
      return pageUpdated({ ...model, sectionForm: undefined });
    case ActionType.PIECE_DELETE_SECTION_PRESSED:
      return pageUpdated({ ...model, confirmingDelete: action.sectionId });
    case ActionType.PIECE_DELETE_SECTION_CONFIRMED: {
      const deselected = withoutTroubleSpotSection(
        action.sectionId,
        model.selectedSectionId === action.sectionId
          ? { ...model, selectedSectionId: undefined }
          : model,
      );
      return pageUpdated(
        {
          ...deselected,
          confirmingDelete: undefined,
          detailsSectionId: undefined,
        },
        [],
        [{ kind: "DeleteSection", sectionId: action.sectionId }],
      );
    }
    case ActionType.PIECE_DELETE_SECTION_CANCELLED:
      return pageUpdated({ ...model, confirmingDelete: undefined });
    case ActionType.PIECE_SUGGEST_PRESSED:
      return pageUpdated(suggest(model));
    case ActionType.PIECE_SUGGESTION_SELECTED: {
      const range = [
        action.suggested.startMeasure,
        action.suggested.endMeasure,
      ] as const;
      return selectRange(
        session,
        rememberKeys(
          [range],
          closeMenu({
            ...model,
            temporaryRange: range,
            selectedSectionId: undefined,
            rangePick: { kind: "NotPicking" },
          }),
        ),
      );
    }
    case ActionType.PIECE_SUGGESTION_KEPT: {
      const { suggested } = action;
      const range = [suggested.startMeasure, suggested.endMeasure] as const;
      return pageUpdated(
        rememberKeys([range], withoutSuggestion(suggested.position, model)),
        [],
        [
          {
            kind: "CreateSection",
            section: sectionBuilder(session, model, suggested.name, range),
          },
        ],
      );
    }
    case ActionType.PIECE_SUGGESTION_EDIT_PRESSED:
      return pageUpdated({
        ...model,
        detailsSectionId: undefined,
        sectionForm: {
          editing: undefined,
          suggestion: action.suggested.position,
          name: action.suggested.name,
          start: String(action.suggested.startMeasure),
          end: String(action.suggested.endMeasure),
          chosenKey: undefined,
          error: undefined,
        },
      });
    case ActionType.PIECE_SUGGESTION_DISMISSED:
      return pageUpdated(withoutSuggestion(action.suggested.position, model));
    case ActionType.PIECE_ALL_SUGGESTIONS_KEPT:
      return keepAllSuggestions(session, model);
    case ActionType.PIECE_KEY_PICKER_OPENED:
      return pageUpdated({ ...model, keyPickerOpen: true });
    case ActionType.PIECE_PIECE_KEY_CHOSEN: {
      const piece = { ...model.piece, chosenKey: action.chosenKey };
      return pageUpdated(
        { ...model, piece },
        [],
        [{ kind: "UpdatePiece", piece }],
      );
    }
    case ActionType.PIECE_SECTION_DETAILS_OPENED:
      return pageUpdated({
        ...model,
        detailsSectionId: action.sectionId,
        confirmingDelete: undefined,
        sectionForm: undefined,
      });
    case ActionType.PIECE_SECTION_DETAILS_CLOSED:
      return pageUpdated({
        ...model,
        detailsSectionId: undefined,
        confirmingDelete: undefined,
      });
    case ActionType.PIECE_MODE_CHOSEN: {
      const [stopped, stopEffects] = stop(model);
      return pageUpdated(
        closeMenu({ ...stopped, mode: action.mode }),
        stopEffects,
        [{ kind: "ModeRemembered", mode: action.mode }],
      );
    }
    case ActionType.PIECE_START_PRESSED:
      return startOrResume(session, model);
    case ActionType.PIECE_PAUSE_PRESSED:
      return model.activity.kind === "Listening"
        ? pageUpdated({ ...model, activity: { kind: "ListenPaused" } }, [
            SoundEffect.stopPlayback(),
          ])
        : pageUpdated(model);
    case ActionType.PIECE_STOP_PRESSED:
      return stop(model);
    case ActionType.PIECE_AGAIN_PRESSED:
      return startMode(session, {
        ...model,
        activity: { kind: "Idle" },
        cursor: model.restartAt ?? model.runStart,
      });
    case ActionType.PIECE_NEXT_SECTION_PRESSED: {
      const [selected] = respond(
        session,
        actions.pieceSectionSelected(action.sectionId),
        model,
      );
      return startMode(session, selected);
    }
    case ActionType.PIECE_SHOW_MISTAKES_PRESSED:
      return showMistakes(session, action.attempt, model);
    case ActionType.PIECE_SUMMARY_DISMISSED:
      return pageUpdated(revealMistakes(rewound(model)));
    case ActionType.PIECE_TROUBLE_SPOT_CHOSEN:
      return practiceTroubleSpot(session, troubleSpotOffer(model), model);
    case ActionType.PIECE_STUMBLE_CHOSEN:
      return practiceStumble(session, model);
    case ActionType.PIECE_BOTH_HANDS_PRESSED:
      return startMode(session, {
        ...model,
        activity: { kind: "Idle" },
        cursor: model.restartAt ?? model.runStart,
        hands: "Both",
      });
    case ActionType.PIECE_BACK_TO_SECTION_PRESSED:
      return backToSection(session, model);
    case ActionType.PIECE_SHORTCUT_PRESSED:
      return shortcut(session, action.key, model);
    case ActionType.PIECE_KEY_DOWN:
      return isShortcut(action.key, action.targetTagName)
        ? shortcut(session, action.key, model)
        : pageUpdated(model);
    case ActionType.PIECE_KEYBOARD_TOGGLED:
      return pageUpdated({ ...model, keyboardShown: !model.keyboardShown });
    case ActionType.PIECE_NOTE_COLORS_TOGGLED:
      return noteColorsChanged(session, model, (noteColors) => ({
        ...noteColors,
        enabled: !noteColors.enabled,
      }));
    case ActionType.PIECE_OTHER_HAND_TOGGLED:
      return otherHandToggled(session, model);
    case ActionType.PIECE_SCREEN_KEY_PRESSED:
      return pageUpdated(
        model,
        [],
        [{ kind: "KeyPressed", midi: action.midi }],
      );
    case ActionType.PIECE_SCREEN_KEY_RELEASED:
      return pageUpdated(
        model,
        [],
        [{ kind: "KeyReleased", midi: action.midi }],
      );
    case ActionType.PIECE_CURSOR_PLACED:
      return pageUpdated({ ...model, cursorBox: action.box });
    case ActionType.PIECE_IDLE_TIME_ELAPSED: {
      const { activity } = model;
      return activity.kind === "Learning" &&
        activity.keyPresses === action.keyPresses
        ? pageUpdated({
            ...model,
            activity: {
              ...activity,
              engine: Engine.forgetWrongNotes(activity.engine),
            },
          })
        : pageUpdated(model);
    }
    case ActionType.PIECE_ACCOMPANIMENT_REACHED: {
      const { activity } = model;
      return activity.kind === "Learning" &&
        Engine.currentStep(activity.engine)?.index === action.waitingAt
        ? pageUpdated({ ...model, cursor: action.index })
        : pageUpdated(model);
    }
    case ActionType.PIECE_CHORD_WINDOW_ELAPSED: {
      const { activity } = model;
      if (activity.kind !== "Learning") return pageUpdated(model);
      const engine = Engine.expire(action.now, activity.engine);
      return pageUpdated({
        ...model,
        activity: { ...activity, engine },
        correctMidis: Engine.playedMidis(engine),
      });
    }
    default:
      return pageUpdated(model);
  }
}

function closeMenu(model: Model): Model {
  return {
    ...model,
    openMenu: "NoMenu",
    keyPickerOpen: false,
    detailsSectionId: undefined,
    confirmingDelete: undefined,
  };
}

/**
 * Starts the current mode from the cursor, or resumes listening after a pause.
 * Nothing happens while a mode runs or a summary is shown.
 */
function startOrResume(session: Session.Session, model: Model): Next {
  switch (model.activity.kind) {
    case "Idle":
      return startMode(session, model);
    case "ListenPaused":
      return startListening(session, model.cursor, model);
    default:
      return pageUpdated(model);
  }
}

/** Starts the current mode from the cursor, or from the start of the active range when the cursor lies outside it. */
function startMode(session: Session.Session, model: Model): Next {
  const from = activeSteps(session, model).some(
    (step) => step.index === model.cursor,
  )
    ? model.cursor
    : rangeStartIndex(session, model);
  const ready: Model = {
    ...model,
    cursor: from,
    runStart: from,
    sectionOffer: undefined,
    review: undefined,
    restartAt: undefined,
  };
  switch (model.mode) {
    case "Listen":
      return startListening(session, from, ready);
    case "Learn":
      return startPracticing(session, ready);
    case "Perform":
      return startPlaying(session, ready);
  }
}

/**
 * Stops any run, returning the cursor to where it began.
 * A Learn or Perform run stopped early is not recorded, but its mistakes so far are kept for review,
 * and a run over a trouble spot stopped before its first key keeps the spot's mistakes marked.
 */
function stop(model: Model): PageUpdate<Model, never> {
  const stopped: Model = {
    ...rewound(model),
    correctMidis: [],
    wrongMidi: undefined,
    review: model.review ?? reviewSoFar(model),
  };
  switch (model.activity.kind) {
    case "Listening":
      return pageUpdated(stopped, [SoundEffect.stopPlayback()]);
    case "Learning":
      return pageUpdated(stopped, [SoundEffect.stopSounds()]);
    case "Performing":
      return pageUpdated(stopped, [SoundEffect.stopPlayback()]);
    case "ListenPaused":
    case "LearnSummary":
    case "PerformSummary":
      return pageUpdated(stopped);
    case "Idle":
      return pageUpdated(model);
  }
}

/**
 * Ends any run or summary with the cursor where the next run starts: where the last one began,
 * or the section's start after a run that going back to the section began partway through.
 */
function rewound(model: Model): Model {
  const cursor = model.restartAt ?? model.runStart;
  return {
    ...model,
    activity: { kind: "Idle" },
    cursor,
    runStart: cursor,
    restartAt: undefined,
  };
}

function shortcut(session: Session.Session, key: string, model: Model): Next {
  const { activity } = model;
  const summaryShown =
    activity.kind === "LearnSummary" || activity.kind === "PerformSummary";
  if (key === "Escape") {
    if (model.openMenu !== "NoMenu" || model.sectionOffer !== undefined)
      return pageUpdated(closeMenu({ ...model, sectionOffer: undefined }));
    if (model.rangePick.kind !== "NotPicking")
      return pageUpdated({ ...model, rangePick: { kind: "NotPicking" } });
    if (summaryShown)
      return respond(session, actions.pieceSummaryDismissed(), model);
    return stop(model);
  }
  if (key === " ") {
    if (activity.kind === "Listening")
      return respond(session, actions.piecePausePressed(), model);
    if (summaryShown) return mainSummaryAction(session, model);
    return startOrResume(session, model);
  }
  if (key === "1")
    return respond(session, actions.pieceModeChosen("Listen"), model);
  if (key === "2")
    return respond(session, actions.pieceModeChosen("Learn"), model);
  if (key === "3")
    return respond(session, actions.pieceModeChosen("Perform"), model);
  return pageUpdated(model);
}

/** Takes the summary's main action, the one it highlights. */
function mainSummaryAction(session: Session.Session, model: Model): Next {
  const main =
    model.lastRun === undefined
      ? undefined
      : PieceSummary.summaryActions(session, model, model.lastRun)[0];
  return main === undefined
    ? pageUpdated(model)
    : respond(session, PieceSummary.summaryActionMessage(main), model);
}

function ignoredTargets(key: string): readonly string[] {
  return key === " "
    ? ["INPUT", "TEXTAREA", "SELECT", "BUTTON", "A"]
    : ["INPUT", "TEXTAREA", "SELECT"];
}

/**
 * Makes the range the model now names active, with the cursor at its start.
 * Any trouble spot practice ends, and the mode, hands, and tempo of the run over the section that found the first spot come back.
 */
function selectRange(session: Session.Session, model: Model): Next {
  const practice =
    model.troubleSpot === undefined ? undefined : outermost(model.troubleSpot);
  const stopped: Model = {
    ...model,
    ...(practice === undefined
      ? {}
      : {
          mode: practice.mode,
          hands: practice.hands,
          tempoPercent: practice.tempoPercent,
        }),
    activity: { kind: "Idle" },
    correctMidis: [],
    wrongMidi: undefined,
    review: undefined,
    troubleSpot: undefined,
    restartAt: undefined,
  };
  return pageUpdated(
    {
      ...stopped,
      cursor: rangeStartIndex(session, stopped),
      runStart: rangeStartIndex(session, stopped),
    },
    [SoundEffect.stopPlayback()],
    practice === undefined
      ? []
      : [{ kind: "ModeRemembered", mode: practice.mode }],
  );
}

function isDividing(model: Model): boolean {
  return model.rangePick.kind === "Dividing";
}

/** Makes the measures a temporary range in place of any selected section or range being picked. */
function selectTemporaryRange(
  session: Session.Session,
  range: Range,
  model: Model,
): Next {
  return selectRange(
    session,
    rememberKeys(
      [range],
      closeMenu({
        ...model,
        rangePick: { kind: "NotPicking" },
        temporaryRange: range,
        selectedSectionId: undefined,
        sectionOffer: undefined,
      }),
    ),
  );
}

function measureTapped(
  session: Session.Session,
  measure: number,
  box: MeasureBox | undefined,
  model: Model,
): Next {
  const { rangePick } = model;
  switch (rangePick.kind) {
    case "PickingStart":
      return pageUpdated({
        ...model,
        rangePick: { kind: "PickingEnd", value: measure },
      });
    case "PickingEnd": {
      const range = [
        Math.min(rangePick.value, measure),
        Math.max(rangePick.value, measure),
      ] as const;
      return selectRange(
        session,
        rememberKeys([range], {
          ...model,
          rangePick: { kind: "NotPicking" },
          temporaryRange: range,
          selectedSectionId: undefined,
        }),
      );
    }
    case "Dividing": {
      const [start, end] = rangePick.range;
      return measure > start && measure <= end
        ? pageUpdated({
            ...model,
            rangePick: {
              ...rangePick,
              divisions: toggle(measure, rangePick.divisions),
            },
          })
        : pageUpdated(model);
    }
    case "NotPicking": {
      if (isOutsideActiveRange(session, measure, model))
        return pageUpdated(
          closeMenu({ ...model, sectionOffer: { measure, box } }),
        );
      const step = firstStepOfMeasure(measure, activeSteps(session, model));
      return step === undefined
        ? pageUpdated({ ...model, sectionOffer: undefined })
        : moveTo(
            session,
            step,
            closeMenu({ ...model, sectionOffer: undefined }),
          );
    }
  }
}

function isOutsideActiveRange(
  session: Session.Session,
  measure: number,
  model: Model,
): boolean {
  const range = activeRange(session, model);
  return range !== undefined && (measure < range[0] || measure > range[1]);
}

/**
 * Selects the section the user chose after tapping a measure outside the active range,
 * and moves the cursor to that measure or leaves it at the section's start, as they chose.
 */
function chooseOfferedSection(
  session: Session.Session,
  { target, place }: Readonly<{ target: Target; place: CursorPlace }>,
  model: Model,
): Next {
  const [chosen, effects, requests] = respond(
    session,
    selectionAction(target),
    model,
  );
  const selected: Model = { ...chosen, sectionOffer: undefined };
  const offer = model.sectionOffer;
  const step =
    offer === undefined || place === "AtSectionStart"
      ? undefined
      : firstStepOfMeasure(offer.measure, activeSteps(session, selected));
  const cursor = step?.index ?? selected.cursor;
  return pageUpdated(
    { ...selected, cursor, runStart: cursor },
    effects,
    requests,
  );
}

function selectionAction(target: Target): AppAction {
  switch (target.kind) {
    case "WholePiece":
      return actions.pieceSectionSelected(undefined);
    case "Saved":
      return actions.pieceSectionSelected(target.sectionId);
    case "Suggested":
      return actions.pieceSuggestionSelected(target.suggested);
  }
}

// TROUBLE SPOTS

/**
 * The trouble spot the summary offers to practice, or `undefined` when there is none.
 * Only a run over a saved section, the whole piece, or a trouble spot of a library piece offers one.
 * A run over a trouble spot offers only a smaller spot within it.
 */
export function troubleSpotOffer(
  model: Model,
): PieceTroubleSpot.Offer | undefined {
  const { review, score } = model;
  return review === undefined ||
    score.kind !== "Loaded" ||
    !offersTroubleSpots(model)
    ? undefined
    : PieceTroubleSpot.offer(review, score.steps, model.troubleSpot?.spot);
}

/** Whether the latest run went back to a section or larger trouble spot from a trouble spot, until the next run starts or its summary is closed. */
export function wentBack(model: Model): boolean {
  return model.restartAt !== undefined;
}

/** Whether runs over the active range can offer a trouble spot: those over a saved section, the whole piece, or a trouble spot of a library piece. */
function offersTroubleSpots(model: Model): boolean {
  return (
    model.origin === "FromLibrary" &&
    (activeSectionId(model) !== undefined || model.troubleSpot !== undefined)
  );
}

/** The practice of the trouble spot found in a run over a section or the whole piece, which the given practice lies within. */
function outermost(practice: TroubleSpotPractice): TroubleSpotPractice {
  return practice.outer === undefined ? practice : outermost(practice.outer);
}

/** Makes trouble spots found in a deleted section lead back to the whole piece. */
function withoutTroubleSpotSection(sectionId: string, model: Model): Model {
  return {
    ...model,
    troubleSpot: withoutSection(sectionId, model.troubleSpot),
  };
}

function withoutSection(
  sectionId: string,
  practice: TroubleSpotPractice | undefined,
): TroubleSpotPractice | undefined {
  return practice?.sectionId === sectionId
    ? {
        ...practice,
        sectionId: undefined,
        outer: withoutSection(sectionId, practice.outer),
      }
    : practice;
}

/**
 * Selects the offered trouble spot as a temporary range and starts a Learn run over it with the hands that stumbled.
 * The mistakes within it stay marked until the first key is played.
 * A spot offered while practicing a larger one lies within that larger one, which going back returns to.
 */
function practiceTroubleSpot(
  session: Session.Session,
  offer: PieceTroubleSpot.Offer | undefined,
  model: Model,
): Next {
  if (offer === undefined || model.review === undefined)
    return pageUpdated(model);
  const { review } = model;
  const { first, last } = offer.range;
  const [selected, effects] = selectRange(
    session,
    rememberKeys(
      [[first, last]],
      closeMenu({
        ...model,
        temporaryRange: [first, last],
        selectedSectionId: undefined,
        rangePick: { kind: "NotPicking" },
        sectionOffer: undefined,
        troubleSpot: undefined,
      }),
    ),
  );
  const troubleSpot = {
    spot: offer.spot,
    range: offer.range,
    sectionId: model.troubleSpot?.sectionId ?? model.selectedSectionId,
    mode: model.mode,
    hands: model.hands,
    tempoPercent: review.tempoPercent,
    review,
    outer: model.troubleSpot,
  } satisfies TroubleSpotPractice;
  const [started, startEffects, startRequests] = startMode(session, {
    ...selected,
    mode: "Learn",
    hands: offer.hands,
    troubleSpot,
  });
  return pageUpdated(
    { ...started, review: PieceReview.within(offer.range, review) },
    [...effects, ...startEffects],
    [{ kind: "ModeRemembered", mode: "Learn" }, ...startRequests],
  );
}

/**
 * Looks for a stumble in a Learn run, once a key has been played in it.
 * Only runs that offer a trouble spot are watched, and a run over a trouble spot offers only a smaller spot within it.
 */
function watchForStumble(model: Model): Model {
  const { activity } = model;
  const review = reviewSoFar(model);
  if (
    activity.kind !== "Learning" ||
    review === undefined ||
    !offersTroubleSpots(model)
  )
    return model;
  const stumbles = PieceStumble.watched(
    activity.stumbles,
    PieceTroubleSpot.counted(model.troubleSpot?.spot, review),
    activity.engine.steps,
    model.score.kind === "Loaded" ? model.score.steps : [],
  );
  return {
    ...model,
    activity: {
      ...activity,
      stumbles: {
        ...stumbles,
        current: insidePractice(model, stumbles.current),
      },
    },
  };
}

/** A stumble on offer during a run over a trouble spot, kept within that spot as `PieceTroubleSpot.insideOf` keeps it. */
function insidePractice(
  model: Model,
  stumble: PieceStumble.Stumble | undefined,
): PieceStumble.Stumble | undefined {
  const larger = model.troubleSpot?.spot;
  if (stumble === undefined || larger === undefined) return stumble;
  const offer = PieceTroubleSpot.insideOf(larger, stumble.offer);
  return offer === undefined ? undefined : { ...stumble, offer };
}

/** Stops a Learn run, keeping its mistakes so far, and starts a run over the stumble it offers to practice. */
function practiceStumble(session: Session.Session, model: Model): Next {
  const { activity } = model;
  const offer =
    activity.kind === "Learning" ? activity.stumbles.current?.offer : undefined;
  if (offer === undefined) return pageUpdated(model);
  const [stopped, stopEffects] = stop(model);
  const [practicing, effects, requests] = practiceTroubleSpot(
    session,
    offer,
    stopped,
  );
  return pageUpdated(practicing, [...stopEffects, ...effects], requests);
}

/**
 * Ends the temporary range. A trouble spot being practiced leads back to the section or larger trouble spot it was found in,
 * with the mode, hands, and tempo of the run that found it, and that run's mistakes marked again.
 */
function clearTemporaryRange(session: Session.Session, model: Model): Next {
  const practice = model.troubleSpot;
  const [cleared, effects, requests] =
    practice?.outer === undefined
      ? selectRange(session, {
          ...model,
          temporaryRange: undefined,
          selectedSectionId: practice?.sectionId,
        })
      : selectOuterSpot(session, practice, practice.outer, model);
  return practice === undefined
    ? [cleared, effects, requests]
    : pageUpdated(
        revealMistakes({ ...cleared, review: practice.review }),
        effects,
        requests,
      );
}

/**
 * Selects the larger trouble spot a smaller one was found in, with the mode, hands, and tempo of the run that found the smaller one,
 * and the cursor at the larger spot's start.
 */
function selectOuterSpot(
  session: Session.Session,
  practice: TroubleSpotPractice,
  outer: TroubleSpotPractice,
  model: Model,
): Next {
  const [selected, effects] = selectRange(session, {
    ...model,
    temporaryRange: [outer.range.first, outer.range.last],
    selectedSectionId: undefined,
    troubleSpot: undefined,
  });
  return pageUpdated(
    {
      ...selected,
      mode: practice.mode,
      hands: practice.hands,
      tempoPercent: practice.tempoPercent,
      troubleSpot: outer,
    },
    effects,
    [{ kind: "ModeRemembered", mode: practice.mode }],
  );
}

/**
 * Selects the section or larger trouble spot a trouble spot was found in again, with the mode, hands, and tempo of the run that found it,
 * and starts a run one measure before where the trouble spot's practice began, as `PieceTroubleSpotLeadIn.backStart` gives it.
 * The runs after it start from the start of what it went back to.
 */
function backToSection(session: Session.Session, model: Model): Next {
  const practice = model.troubleSpot;
  if (practice === undefined) return pageUpdated(model);
  const [selected, effects, requests] =
    practice.outer === undefined
      ? respond(
          session,
          actions.pieceSectionSelected(practice.sectionId),
          model,
        )
      : selectOuterSpot(session, practice, practice.outer, model);
  const cursor =
    PieceTroubleSpotLeadIn.backStart(
      practice.range.first,
      activeSteps(session, selected),
    )?.index ?? selected.cursor;
  const [started, startEffects, startRequests] = startMode(session, {
    ...selected,
    cursor,
    runStart: cursor,
  });
  return pageUpdated(
    { ...started, restartAt: selected.runStart },
    [...effects, ...startEffects],
    [...requests, ...startRequests],
  );
}

function moveTo(session: Session.Session, step: Step.Step, model: Model): Next {
  const { activity } = model;
  switch (activity.kind) {
    case "Listening":
      return startListening(session, step.index, {
        ...model,
        runStart: step.index,
      });
    case "Learning": {
      const position = Math.max(
        0,
        activeSteps(session, model).findIndex(
          (candidate) => candidate.index === step.index,
        ),
      );
      const engine = Engine.jumpTo(position, activity.engine);
      return pageUpdated({
        ...model,
        activity: { ...activity, engine },
        cursor: cursorFor(engine, model.cursor),
        correctMidis: [],
        wrongMidi: undefined,
      });
    }
    case "Performing":
      return pageUpdated(model);
    default:
      return pageUpdated({
        ...model,
        cursor: step.index,
        runStart: step.index,
      });
  }
}

function toggle(value: number, values: readonly number[]): readonly number[] {
  return values.includes(value)
    ? values.filter((candidate) => candidate !== value)
    : [value, ...values];
}

function finishDivision(session: Session.Session, model: Model): Next {
  const { rangePick } = model;
  if (rangePick.kind !== "Dividing") return pageUpdated(model);
  const parts = Section.divide(
    rangePick.range[0],
    rangePick.range[1],
    rangePick.divisions,
  );
  const next = rememberKeys(parts, {
    ...model,
    rangePick: { kind: "NotPicking" },
    openMenu: "SectionMenu",
  });
  return parts.length > 1
    ? pageUpdated(
        next,
        [],
        [
          {
            kind: "CreateSections",
            sections: parts.map(([first, last]) =>
              sectionBuilder(session, model, Section.rangeName(first, last), [
                first,
                last,
              ]),
            ),
          },
        ],
      )
    : pageUpdated(next);
}

/** Builds a section of this piece over a range of measures. The app gives it an id. */
function sectionBuilder(
  session: Session.Session,
  model: Model,
  name: string,
  [start, end]: Range,
): WithoutId<Section.Section> {
  return {
    pieceId: model.piece.id,
    name,
    startMeasure: start,
    endMeasure: end,
    chosenKey: undefined,
    createdAt: session.now,
    updatedAt: session.now,
  };
}

// SUGGESTIONS

function suggest(model: Model): Model {
  if (model.score.kind !== "Loaded") return model;
  const found = SectionSuggestions.workOut(
    model.score.measures,
    model.score.steps,
  );
  return found.length === 0
    ? { ...model, suggestions: { kind: "NoneFound" } }
    : rememberKeys(
        found.map(
          (suggested) =>
            [suggested.startMeasure, suggested.endMeasure] as const,
        ),
        { ...model, suggestions: { kind: "Listed", value: found } },
      );
}

function withoutSuggestion(position: number, model: Model): Model {
  if (model.suggestions.kind !== "Listed") return model;
  const remaining = model.suggestions.value.filter(
    (suggested) => suggested.position !== position,
  );
  return remaining.length === 0
    ? { ...model, suggestions: { kind: "NotSuggested" } }
    : { ...model, suggestions: { kind: "Listed", value: remaining } };
}

function keepAllSuggestions(session: Session.Session, model: Model): Next {
  const { suggestions } = model;
  if (suggestions.kind !== "Listed") return pageUpdated(model);
  return pageUpdated(
    { ...model, suggestions: { kind: "NotSuggested" } },
    [],
    [
      {
        kind: "CreateSections",
        sections: suggestions.value.map((suggested) =>
          sectionBuilder(session, model, suggested.name, [
            suggested.startMeasure,
            suggested.endMeasure,
          ]),
        ),
      },
    ],
  );
}

// LISTENING

function startListening(
  session: Session.Session,
  fromIndex: number,
  model: Model,
): Next {
  const steps = activeSteps(session, model);
  const start = model.loop ? rangeStartIndex(session, model) : fromIndex;
  const options = { hands: model.hands, tempoPercent: model.tempoPercent };
  const remaining = steps.filter((step) => step.index >= start);
  const schedule = Schedule.build(options, remaining);
  if (schedule.length === 0) return pageUpdated(model);
  const clicks = model.metronome ? Schedule.clicks(options, remaining) : [];
  return pageUpdated(
    { ...model, activity: { kind: "Listening" }, cursor: start },
    [
      SoundEffect.startPlayback(
        session.data.settings.soundOutput,
        model.loop,
        schedule,
        clicks,
      ),
    ],
  );
}

/**
 * Has the metronome while practicing or performing, or the playback while listening, follow a change of tempo or metronome.
 * A run being performed keeps its tempo, so only a change of metronome reaches it.
 */
function restartSounds(session: Session.Session, model: Model): Next {
  const { activity } = model;
  switch (activity.kind) {
    case "Learning":
      return pageUpdated(model, [practiceClicks(session, model)]);
    case "Performing":
      return pageUpdated(model, [
        SoundEffect.setPlaybackClicks(
          PiecePlay.clicks(model.metronome, activity),
        ),
      ]);
    default:
      return restartIfListening(session, model);
  }
}

/**
 * Restarts a run so that it plays or expects the newly chosen hands.
 * Listen and Learn runs go on from the cursor. A Perform run starts over from where it began, since its score covers the whole run, and the run left off is not recorded.
 * A Learn run stops instead when those hands have nothing left to play.
 */
function restartForHands(session: Session.Session, model: Model): Next {
  const idle: Model = { ...model, activity: { kind: "Idle" } };
  switch (model.activity.kind) {
    case "Learning":
      return keepRunning(startPracticing(session, idle), model);
    case "Performing":
      return keepRunning(
        startPlaying(session, { ...idle, cursor: model.runStart }),
        model,
      );
    default:
      return restartIfListening(session, model);
  }
}

/** Gives the restarted run, or stops the original one when the restart found nothing to play. */
function keepRunning(restarted: Next, model: Model): Next {
  return restarted[0].activity.kind === model.activity.kind
    ? restarted
    : stop(model);
}

function restartIfListening(session: Session.Session, model: Model): Next {
  return model.activity.kind === "Listening"
    ? startListening(session, model.cursor, model)
    : pageUpdated(model);
}

export function onPlaybackStarted(originMs: number, model: Model): Model {
  const { activity } = model;
  return activity.kind === "Performing"
    ? {
        ...model,
        activity: {
          kind: "Performing",
          ...PiecePlay.withOrigin(originMs, activity),
        },
      }
    : model;
}

export function onPlaybackPosition(index: number, model: Model): Model {
  const { activity } = model;
  switch (activity.kind) {
    case "Listening":
      return { ...model, cursor: index };
    case "Performing": {
      const reached = PiecePlay.reach(index, activity);
      return {
        ...model,
        activity: { kind: "Performing", ...reached },
        cursor: PiecePlay.cursorIndex(reached) ?? model.cursor,
      };
    }
    default:
      return model;
  }
}

export function onPlaybackEnded(session: Session.Session, model: Model): Next {
  return keepRequestsFor(model.origin, playbackEnded(session, model));
}

function playbackEnded(session: Session.Session, model: Model): Next {
  const { activity } = model;
  switch (activity.kind) {
    case "Listening":
      return pageUpdated({
        ...model,
        activity: { kind: "Idle" },
        cursor: model.runStart,
      });
    case "Performing":
      return finishPlaying(session, activity, model);
    default:
      return pageUpdated(model);
  }
}

// PRACTICING

function startPracticing(session: Session.Session, model: Model): Next {
  const steps = activeSteps(session, model);
  const engine = Engine.jumpTo(
    Math.max(
      0,
      steps.findIndex((step) => step.index === model.cursor),
    ),
    Engine.start(model.hands, steps),
  );
  if (Engine.isFinished(engine)) return pageUpdated(model);
  return pageUpdated(
    {
      ...model,
      activity: {
        kind: "Learning",
        engine,
        startedAt: session.now,
        keyPresses: 0,
        stumbles: PieceStumble.unwatched,
      },
      cursor: cursorFor(engine, model.cursor),
      correctMidis: [],
      wrongMidi: undefined,
    },
    [practiceClicks(session, model)],
  );
}

/** Starts the metronome at the practiced range's tempo when it is on, and otherwise stops any playback. */
function practiceClicks(session: Session.Session, model: Model): Effect {
  if (!model.metronome) return SoundEffect.stopPlayback();
  const beat = Timing.beat(
    { hands: model.hands, tempoPercent: model.tempoPercent },
    activeSteps(session, model),
  );
  return beat === undefined
    ? SoundEffect.stopPlayback()
    : SoundEffect.startMetronome(beat);
}

/** Handles a key pressed on the instrument or the on-screen keyboard. */
export function onNoteOn(
  session: Session.Session,
  timing: Engine.Timing,
  midi: number,
  model: Model,
): Next {
  return keepRequestsFor(model.origin, noteOn(session, timing, midi, model));
}

function noteOn(
  session: Session.Session,
  timing: Engine.Timing,
  midi: number,
  model: Model,
): Next {
  const { activity } = model;
  switch (activity.kind) {
    case "Learning": {
      const [engine, event] = Engine.noteOn(timing, midi, activity.engine);
      const keyPresses = activity.keyPresses + 1;
      const [applied, effects, requests] = applyEvent(
        session,
        midi,
        event,
        {
          ...model,
          activity: { ...activity, engine, keyPresses },
          review: undefined,
        },
        activity.startedAt,
      );
      return pageUpdated(
        watchForStumble(applied),
        [
          ...effects,
          delay(hintIdleMillis, actions.pieceIdleTimeElapsed(keyPresses)),
        ],
        requests,
      );
    }
    case "Performing":
      return pageUpdated(
        {
          ...model,
          activity: {
            kind: "Performing",
            ...PiecePlay.strike(timing, midi, activity),
          },
        },
        ownSoundFor(session, midi),
      );
    default:
      return pageUpdated(model);
  }
}

/** Handles a key let go on the instrument or the on-screen keyboard. */
export function onNoteOff(
  timing: Engine.Timing,
  midi: number,
  model: Model,
): Next {
  const { activity } = model;
  return activity.kind === "Learning"
    ? pageUpdated(
        {
          ...model,
          activity: {
            ...activity,
            engine: Engine.noteOff(timing, midi, activity.engine),
          },
        },
        expireChordLater(timing),
      )
    : pageUpdated(model);
}

/**
 * Checks again once the chord window has passed after a key is let go, so that the key loses its
 * mark if the rest of the chord has not been played by then.
 */
function expireChordLater(timing: Engine.Timing): readonly Effect[] {
  if (timing.kind === "Untimed") return [];
  const wait = Engine.chordWindowMillis + 20;
  return [delay(wait, actions.pieceChordWindowElapsed(timing.value + wait))];
}

function applyEvent(
  session: Session.Session,
  midi: number,
  event: Engine.Event,
  model: Model,
  startedAt: Posix,
): Next {
  const ownSound = ownSoundFor(session, midi);
  const { activity } = model;
  if (event.kind === "WrongNote")
    return pageUpdated({ ...model, wrongMidi: event.value }, ownSound);
  if (activity.kind !== "Learning") return pageUpdated(model);
  switch (event.kind) {
    case "Advanced": {
      const next = Engine.currentStep(activity.engine);
      return pageUpdated(
        {
          ...model,
          cursor: next
            ? cursorAfterAdvancing(model, event.passed, next)
            : model.cursor,
          correctMidis: [],
          wrongMidi: undefined,
        },
        [
          ...ownSound,
          ...accompaniment(session, model, event.passed),
          ...accompanimentCursorMoves(model, event.passed, next),
        ],
      );
    }
    case "ChordInProgress":
      return pageUpdated(
        {
          ...model,
          correctMidis: Engine.playedMidis(activity.engine),
          wrongMidi: undefined,
        },
        ownSound,
      );
    case "Ignored":
      return pageUpdated(model, ownSound);
    case "Finished": {
      const summary = {
        accuracy: event.accuracy,
        wrongCount: event.wrongCount,
        stepsCompleted: event.stepsCompleted,
        hands: event.hands,
        mistakes: event.mistakes,
      } satisfies Engine.Summary;
      const durationMs = session.now - startedAt;
      const lastPassed = activeSteps(session, model).slice(-1);
      const whole = coversEveryStep(session, model, summary.stepsCompleted);
      const build = partialUnless(
        whole,
        model,
        learnAttempt(model, summary, durationMs, startedAt),
      );
      return pageUpdated(
        revealMistakes({
          ...model,
          activity: { kind: "LearnSummary", summary, durationMs },
          correctMidis: [],
          wrongMidi: undefined,
          lastRun: lastRunOf(session, model, build),
          review: runReview(session, model, summary),
        }),
        [
          ...ownSound,
          ...accompaniment(session, model, lastPassed),
          SoundEffect.stopPlayback(),
          focus(summaryMainActionId),
        ],
        attemptRequests(model, whole, build),
      );
    }
  }
}

/** Sounds a key the user struck, when they have chosen to hear their own notes. */
function ownSoundFor(
  session: Session.Session,
  midi: number,
): readonly Effect[] {
  return session.data.settings.hearOwnNotes
    ? [
        SoundEffect.playNotes(session.data.settings.soundOutput, [
          { midi, durationSeconds: 0.6 },
        ]),
      ]
    : [];
}

/**
 * Sounds the notes of the hand the user is not practicing, for the steps just passed,
 * at the piece's tempo scaled by the tempo setting, unless the user has turned that off.
 */
function accompaniment(
  session: Session.Session,
  model: Model,
  passed: readonly Step.Step[],
): readonly Effect[] {
  const options = accompanimentOptions(model);
  return options === undefined || !session.data.settings.playOtherHand
    ? []
    : PieceAccompaniment.sounds(
        session.data.settings.soundOutput,
        options,
        passed,
      );
}

/** Where the cursor goes when the user plays a step: with one hand, it keeps pace with the other hand. */
function cursorAfterAdvancing(
  model: Model,
  passed: readonly Step.Step[],
  next: Step.Step,
): number {
  return accompanimentOptions(model) === undefined
    ? next.index
    : PieceAccompaniment.cursorAfter(passed, next);
}

function accompanimentCursorMoves(
  model: Model,
  passed: readonly Step.Step[],
  next: Step.Step | undefined,
): readonly Effect[] {
  const options = accompanimentOptions(model);
  return options === undefined || next === undefined
    ? []
    : PieceAccompaniment.cursorMoves(options, passed, next);
}

function accompanimentOptions(model: Model): Schedule.Options | undefined {
  const otherHands = Hand.other(model.hands);
  return otherHands === undefined
    ? undefined
    : { hands: otherHands, tempoPercent: model.tempoPercent };
}

function learnAttempt(
  model: Model,
  summary: Engine.Summary,
  durationMs: number,
  startedAt: Posix,
): AttemptBuilder {
  return (sectionId) => ({
    pieceId: model.piece.id,
    sectionId,
    mode: "LearnMode",
    hands: summary.hands,
    tempoPercent: model.tempoPercent,
    accuracy: summary.accuracy,
    timing: undefined,
    wrongNotes: summary.wrongCount,
    stepsPlayed: summary.stepsCompleted,
    startedAt,
    durationMs,
    mistakes: summary.mistakes,
    partialFrom: undefined,
  });
}

/** Marks the attempts a builder makes as partial, from the measure the run began at, unless the run went through every step of its range. */
function partialUnless(
  whole: boolean,
  model: Model,
  build: AttemptBuilder,
): AttemptBuilder {
  const from =
    model.score.kind === "Loaded"
      ? model.score.steps[model.runStart]?.measureNumber
      : undefined;
  return (sectionId) => ({
    ...build(sectionId),
    partialFrom: whole ? undefined : from,
  });
}

/** The run just finished, with the best score the same hands had in that mode before it. */
function lastRunOf(
  session: Session.Session,
  model: Model,
  build: AttemptBuilder,
): LastRun {
  const attempt = { ...build(activeSectionId(model) ?? ""), id: "" };
  const earlier = Attempt.forSection(
    attempt.sectionId,
    Session.attemptsForPiece(model.piece.id, session),
  );
  return {
    attempt,
    previousBest:
      attempt.mode === "LearnMode"
        ? Score.learned(attempt.hands, earlier)
        : Score.best("PerformMode", attempt.hands, earlier),
  };
}

/** The mistakes of the run just finished, over the steps from where it began to the end of the active range. */
function runReview(
  session: Session.Session,
  model: Model,
  summary: Readonly<{ hands: Hand.Hands; mistakes: Review["mistakes"] }>,
): Review {
  return {
    hands: summary.hands,
    tempoPercent: model.tempoPercent,
    steps: activeSteps(session, model).filter(
      (step) => step.index >= model.runStart,
    ),
    mistakes: summary.mistakes,
    coldStart: isColdStart(model),
  };
}

/** Selects the section of a past attempt and shows its mistakes on the score. */
function showMistakes(
  session: Session.Session,
  attempt: Attempt.Attempt,
  model: Model,
): Next {
  const [selected, effects, requests] = respond(
    session,
    actions.pieceSectionSelected(
      attempt.sectionId === model.piece.id ? undefined : attempt.sectionId,
    ),
    model,
  );
  const review =
    attempt.mistakes === undefined
      ? undefined
      : {
          hands: attempt.hands,
          tempoPercent: attempt.tempoPercent,
          steps: activeSteps(session, selected),
          mistakes: attempt.mistakes,
        };
  return pageUpdated(
    revealMistakes({ ...selected, review }),
    effects,
    requests,
  );
}

/**
 * Asks the score to scroll to the first measure with mistakes under review, if there is one,
 * or, when a trouble spot is offered, to the first measure with mistakes within it.
 */
function revealMistakes(model: Model): Model {
  const offer = troubleSpotOffer(model);
  const measure =
    model.review === undefined
      ? undefined
      : PieceReview.firstMeasure(
          offer === undefined
            ? model.review
            : PieceReview.within(offer.spot, model.review),
        );
  return measure === undefined
    ? model
    : {
        ...model,
        reveal: { measure, serial: (model.reveal?.serial ?? 0) + 1 },
      };
}

/** The mistakes of a Learn or Perform run so far, over the steps it has reached, or `undefined` when no such run is under way. */
function reviewSoFar(model: Model): Review | undefined {
  const { activity } = model;
  switch (activity.kind) {
    case "Learning": {
      const { engine } = activity;
      const reached = Engine.currentStep(engine)?.index ?? model.cursor;
      return {
        hands: engine.hands,
        tempoPercent: model.tempoPercent,
        steps: engine.steps.filter(
          (step) => step.index >= model.runStart && step.index <= reached,
        ),
        mistakes: Engine.mistakes(engine),
        coldStart: isColdStart(model),
      };
    }
    case "Performing":
      return {
        ...PiecePlay.reviewSoFar(activity, model.tempoPercent),
        coldStart: isColdStart(model),
      };
    default:
      return undefined;
  }
}

/** Whether the run going back to a section or larger trouble spot began partway into it, so that the user came into its first measure cold. */
function isColdStart(model: Model): boolean {
  return wentBack(model) && model.restartAt !== model.runStart;
}

/**
 * Records an attempt against the active section, if there is one, given a builder taking the section's id.
 * Also reports a run through every step of the whole piece.
 */
function attemptRequests(
  model: Model,
  coversEvery: boolean,
  build: AttemptBuilder,
): readonly AppRequest[] {
  const sectionId = activeSectionId(model);
  if (sectionId === undefined) return [];
  const attempt = build(sectionId);
  const record = { kind: "RecordAttempt", attempt } as const;
  return coversEvery && sectionId === model.piece.id
    ? [record, { kind: "WholeRunFinished", attempt }]
    : [record];
}

/** Whether a finished run went through as many steps as the active range has for the hands played, which a run begun partway through does not. */
function coversEveryStep(
  session: Session.Session,
  model: Model,
  stepCount: number,
): boolean {
  return (
    stepCount >=
    activeSteps(session, model).filter(
      (step) => Step.requiredMidis(model.hands, step).length > 0,
    ).length
  );
}

// PLAYING

function startPlaying(session: Session.Session, model: Model): Next {
  const setup = {
    hands: model.hands,
    tempoPercent: model.tempoPercent,
    metronome: model.metronome,
    output: session.data.settings.soundOutput,
    playOtherHand: session.data.settings.playOtherHand,
    now: session.now,
  } satisfies PiecePlay.Setup;
  const started = PiecePlay.start(
    setup,
    activeSteps(session, model).filter((step) => step.index >= model.cursor),
  );
  if (started === undefined) return pageUpdated(model);
  const [run, effect] = started;
  return pageUpdated(
    {
      ...model,
      activity: { kind: "Performing", ...run },
      correctMidis: [],
      wrongMidi: undefined,
    },
    [effect],
  );
}

function finishPlaying(
  session: Session.Session,
  run: PiecePlay.Run,
  model: Model,
): Next {
  const summary = PiecePlay.finish(run);
  const durationMs = session.now - PiecePlay.startedAt(run);
  const whole = coversEveryStep(
    session,
    model,
    unique(summary.perNote.map((note) => note.stepIndex)).length,
  );
  const build = partialUnless(
    whole,
    model,
    performAttempt(model, run, summary, durationMs),
  );
  return pageUpdated(
    revealMistakes({
      ...model,
      activity: { kind: "PerformSummary", summary, durationMs },
      lastRun: lastRunOf(session, model, build),
      review: runReview(session, model, summary),
    }),
    [focus(summaryMainActionId)],
    attemptRequests(model, whole, build),
  );
}

function performAttempt(
  model: Model,
  run: PiecePlay.Run,
  summary: PlayEngine.Summary,
  durationMs: number,
): AttemptBuilder {
  return (sectionId) => ({
    pieceId: model.piece.id,
    sectionId,
    mode: "PerformMode",
    hands: summary.hands,
    tempoPercent: model.tempoPercent,
    accuracy: summary.notes,
    timing: summary.timing,
    wrongNotes: summary.wrongCount,
    stepsPlayed: summary.stepsPlayed,
    startedAt: PiecePlay.startedAt(run),
    durationMs,
    mistakes: summary.mistakes,
    partialFrom: undefined,
  });
}

function cursorFor(engine: Engine.Engine, fallback: number): number {
  return Engine.currentStep(engine)?.index ?? fallback;
}

// SECTION FORM

function emptyForm(start: number, end: number): SectionForm {
  return {
    editing: undefined,
    suggestion: undefined,
    name: "",
    start: String(start),
    end: String(end),
    chosenKey: undefined,
    error: undefined,
  };
}

function submitSectionForm(session: Session.Session, model: Model): Next {
  const { sectionForm: form, score } = model;
  if (form === undefined || score.kind !== "Loaded") return pageUpdated(model);
  const validated = validateForm(score, form);
  if (!validated.ok)
    return pageUpdated({
      ...model,
      sectionForm: { ...form, error: validated.error },
    });
  const [name, start, end] = validated.value;
  const cleared: Model = {
    ...model,
    sectionForm: undefined,
    temporaryRange: undefined,
    troubleSpot: undefined,
  };
  return pageUpdated(
    rememberKeys(
      [[start, end]],
      form.suggestion === undefined
        ? cleared
        : withoutSuggestion(form.suggestion, cleared),
    ),
    [],
    [saveSection(session, model, form, [name, start, end])],
  );
}

/** Stores a new section, or the edited section with its new name and range. */
function saveSection(
  session: Session.Session,
  model: Model,
  form: SectionForm,
  [name, start, end]: readonly [string, number, number],
): AppRequest {
  return form.editing === undefined
    ? {
        kind: "CreateSection",
        section: {
          ...sectionBuilder(session, model, name, [start, end]),
          chosenKey: form.chosenKey,
        },
      }
    : {
        kind: "UpdateSection",
        section: {
          ...form.editing,
          name,
          startMeasure: start,
          endMeasure: end,
          chosenKey: form.chosenKey,
          updatedAt: session.now,
        },
      };
}

function validateForm(
  info: ScoreInfo,
  form: SectionForm,
): Result<string, readonly [string, number, number]> {
  const start = stringToInt(form.start.trim());
  const end = stringToInt(form.end.trim());
  if (start === undefined || end === undefined)
    return err("Start and end must be measure numbers.");
  if (start > end)
    return err("The start measure must not come after the end measure.");
  if (start < info.firstMeasure || end > info.lastMeasure)
    return err(
      `Measures run from ${info.firstMeasure} to ${info.lastMeasure}.`,
    );
  return form.name.trim() === ""
    ? ok([Section.rangeName(start, end), start, end] as const)
    : ok([form.name.trim(), start, end] as const);
}
