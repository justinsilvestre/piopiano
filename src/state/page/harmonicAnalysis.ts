/**
 * The harmonic analysis page: a passage's score with the analysis of it beneath,
 * stepped through one musical event at a time, each sounded as the cursor reaches it.
 * It shows the prepared example, analysed either by hand or by the analysis engine, or a piece from the library, which the engine analyses on the device.
 * The view is in `HarmonicAnalysisView.tsx`.
 */
import { clamp } from "#core/basics.ts";
import { equals } from "#core/equals.ts";
import { ActionType } from "#state/app/actionType.ts";
import { type AppAction, actions } from "#state/app/appAction.ts";
import type { Subscription } from "#state/app/subscription.ts";
import { type Update, updated } from "#state/app/updated.ts";
import {
  analysePassage,
  loadAnalysisPassage,
  readAnalysisScore,
  stopAnalysis,
} from "#state/effects/analysisPassageEffects.ts";
import type { ScoreSource } from "#state/effects/scoreEffects.ts";
import * as SoundEffect from "#state/effects/soundEffects.ts";
import type { Analysis, Layer } from "#state/harmonicAnalysis/analysis.ts";
import { isEndOf } from "#state/harmonicAnalysis/analysisEnd.ts";
import { clementiSonatina } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatina.ts";
import { engineClementiSonatina } from "#state/harmonicAnalysis/clementiSonatina/engineClementiSonatina.ts";
import type { PieceScore } from "#state/harmonicAnalysis/piecePassage.ts";
import { piecePassageOf } from "#state/harmonicAnalysis/piecePassage.ts";
import { measureOf, timeOf } from "#state/harmonicAnalysis/position.ts";
import type { Explanation } from "#state/page/harmonicAnalysisExplanation.ts";
import {
  firstEventFrom,
  onsetsOf,
} from "#state/page/harmonicAnalysisOnsets.ts";
import {
  type OpenChordGroup,
  toggledGroup,
} from "#state/page/harmonicAnalysisOpenChordGroup.ts";
import {
  noRowsKept,
  type RowsKept,
  rowsKeptAt,
} from "#state/page/harmonicAnalysisRowsKept.ts";
import { scoreStepOf } from "#state/page/harmonicAnalysisScoreSteps.ts";
import { notesStruckAt } from "#state/page/harmonicAnalysisSound.ts";
import {
  eventsIn,
  stretchInView,
} from "#state/page/harmonicAnalysisStretch.ts";
import type { PassagePlace } from "#state/route.ts";
import type { ScheduledNote } from "#state/score/schedule.ts";
import type { SoundOutput } from "#state/settings.ts";

/**
 * Who made the analysis shown: written by hand as a reference, or worked out from the notes by the analysis engine,
 * either of the prepared Clementi example, or, on the device, of a piece from the library or a passage prepared in development (see `preparedPassage.ts`).
 */
export type Source = "HandWritten" | "Engine" | "Passage";

/** What the page was opened to analyse: a passage prepared in development, at a place in it, or a piece from the library. */
export type Opened =
  | Readonly<{ kind: "Passage"; place: PassagePlace }>
  | Readonly<{ kind: "Piece"; piece: PieceShown }>;

export type PieceShown = Readonly<{
  id: string;
  title: string;
  composer: string;
}>;

/**
 * A passage analysed on the device, from the moment it is asked for until its analysis is worked out.
 * While the analysis is worked out, the part worked out so far can be shown. `events` is the number of events the passage has.
 */
export type Prepared =
  | Readonly<{ kind: "Loading"; opened: Opened }>
  | Readonly<{
      kind: "Analysing";
      opened: Opened;
      events: number;
      soFar: Analysis | undefined;
    }>
  | Readonly<{
      kind: "Ready";
      opened: Opened;
      analysis: Analysis;
      /** How long the analysis took to work out, in seconds. */
      seconds: number;
    }>
  | Readonly<{ kind: "Failed"; opened: Opened; reason: string }>;

/** The score's zoom, in percent. */
export const SCORE_ZOOM = 70;

export function analysisOf(model: Model): Analysis {
  if (model.source === "Passage") return preparedAnalysisOf(model.prepared);
  return model.source === "Engine"
    ? engineClementiSonatina()
    : clementiSonatina;
}

function preparedAnalysisOf(prepared: Prepared | undefined): Analysis {
  if (prepared?.kind === "Ready") return prepared.analysis;
  if (prepared?.kind === "Analysing") return prepared.soFar ?? NO_ANALYSIS;
  return NO_ANALYSIS;
}

/** What is shown of a prepared passage before any of its analysis is worked out: nothing. */
const NO_ANALYSIS: Analysis = {
  title: "",
  composer: "",
  excerpt: "",
  musicXml: "",
  firstMeasureNumber: 1,
  measureLength: 1,
  beatLength: 0.25,
  length: 0,
  events: [],
  hypotheses: [],
};

export type Model = Readonly<{
  source: Source;
  /** The latest event heard. Everything shown is what the analysis held after it. */
  eventIndex: number;
  /** How many rows the page keeps under the score: as many as any note the cursor has stood on needs (see `harmonicAnalysisRowsKept.ts`). */
  rowsKept: RowsKept;
  /**
   * The hypothesis whose details are shown, which may be one not proposed yet at the current event.
   * The page follows the most likely way of hearing the passage that takes it.
   */
  chosenId: string | undefined;
  /** Where the score drew its steps, once it has. */
  placement: Placement | undefined;
  /** The part of the score drawn, in pixels from its left, once the score has said. */
  drawn: Drawn | undefined;
  /** The notes that begin at each event, once the score has loaded. */
  notesStruck: readonly (readonly ScheduledNote[])[];
  /** Whether moving the cursor sounds the notes it lands on. */
  playsNotes: boolean;
  /** Whether the "Tension" row and the "Next note" row are drawn under the score. */
  showsTensionAndNextRows: boolean;
  /** The explanation open in a popover, which closes whenever the cursor moves or a hypothesis is chosen. */
  explanation: Explanation | undefined;
  /**
   * What the closer look shows in place of the chosen reading, if anything: how far a note lies from rest, or one thing expected.
   * Neither changes the way of hearing followed.
   */
  inspected: Inspected | undefined;
  /** The passage analysed on the device, while the source is `Passage`. */
  prepared: Prepared | undefined;
  /** Whether the changes the current note made to less likely readings are all listed, rather than the first few; it goes back to the first few at each note. */
  showsAllChanges: boolean;
  /** The group of rival chord readings open on the chords row, if any. */
  openChordGroup: OpenChordGroup | undefined;
  /** The rows of readings the user has opened to show every row of bars, rather than the top few (see `harmonicAnalysisLaneFolds.ts`). */
  rowsOpened: ReadonlySet<Layer>;
  /** Whether the window is too short for every row of readings to show its top three rows of bars under the score. */
  isWindowShort: boolean;
  /** The reading whose bar is pointed at, if any, so that the bars joined to it are outlined with it (see `harmonicAnalysisLinkedEmphasis.ts`). */
  pointedId: string | undefined;
}>;

export type Inspected =
  | Readonly<{ kind: "Tension"; eventIndex: number }>
  | Readonly<{ kind: "Expectation"; expectationId: string }>
  | Readonly<{
      kind: "Expert";
      expert: string;
      row: "Chords" | "Key";
      start: number;
    }>;

/** The horizontal position of each step of the score and the score's width, in pixels. */
export type Placement = Readonly<{ lefts: readonly number[]; width: number }>;

/** A horizontal extent of the score, in pixels from its left. */
export type Drawn = Readonly<{ left: number; right: number }>;

export const init: Model = {
  source: "HandWritten",
  eventIndex: 0,
  rowsKept: noRowsKept,
  chosenId: undefined,
  placement: undefined,
  drawn: undefined,
  notesStruck: [],
  playsNotes: true,
  showsTensionAndNextRows: false,
  explanation: undefined,
  inspected: undefined,
  prepared: undefined,
  showsAllChanges: false,
  openChordGroup: undefined,
  rowsOpened: new Set(),
  isWindowShort: false,
  pointedId: undefined,
};

/** The page asking for a passage prepared in development, to show it at the place given once its analysis is worked out. */
export function openPassage(place: PassagePlace, model: Model): Update<Model> {
  const prepared = model.prepared;
  const opened = { kind: "Passage", place } as const;
  if (
    prepared?.kind === "Ready" &&
    prepared.opened.kind === "Passage" &&
    prepared.opened.place.name === place.name
  )
    return updated(atOpening({ ...model, prepared: { ...prepared, opened } }));
  return updated(loading(opened, model), loadAnalysisPassage(place.name));
}

/** The page asking for a piece's score, to work out its analysis, unless it shows that piece's analysis already. */
export function openPiece(
  piece: PieceShown,
  score: ScoreSource,
  model: Model,
): Update<Model> {
  const { prepared } = model;
  const isShown =
    prepared?.kind === "Ready" &&
    prepared.opened.kind === "Piece" &&
    prepared.opened.piece.id === piece.id;
  if (isShown) return updated(model);
  return updated(
    loading({ kind: "Piece", piece }, model),
    readAnalysisScore(piece.id, score),
  );
}

/**
 * The page once the user has left it: a passage analysed on the device is let go of, since its analysis holds much memory,
 * and the work on it stops if it is still under way.
 */
export function left(model: Model): Update<Model> {
  const { prepared } = model;
  if (prepared === undefined) return updated(model);
  const next = { ...init, ...preferencesOf(model) };
  return prepared.kind === "Loading" || prepared.kind === "Analysing"
    ? updated(next, stopAnalysis())
    : updated(next);
}

/** What stays as another analysis is opened: what the user chose about how the page behaves and looks, and how tall the window is. */
function preferencesOf(model: Model) {
  return {
    playsNotes: model.playsNotes,
    showsTensionAndNextRows: model.showsTensionAndNextRows,
    isWindowShort: model.isWindowShort,
  };
}

function loading(opened: Opened, model: Model): Model {
  return {
    ...init,
    ...preferencesOf(model),
    source: "Passage",
    prepared: { kind: "Loading", opened },
  };
}

/** The name the effects give the passage opened, which their answers carry. */
function nameOf(opened: Opened): string {
  return opened.kind === "Passage" ? opened.place.name : opened.piece.id;
}

export function update(
  output: SoundOutput,
  action: AppAction,
  model: Model,
): Update<Model> {
  switch (action.type) {
    case ActionType.HARMONIC_ANALYSIS_SOURCE_CHOSEN:
      return updated(withSource(action.source, model));
    case ActionType.HARMONIC_ANALYSIS_STEPPED_BACK:
      return heardAt(output, atEvent(model.eventIndex - 1, model));
    case ActionType.HARMONIC_ANALYSIS_STEPPED_FORWARD:
      return heardAt(output, atEvent(model.eventIndex + 1, model));
    case ActionType.HARMONIC_ANALYSIS_EVENT_CHOSEN:
      return heardAt(output, atEvent(action.eventIndex, model));
    case ActionType.HARMONIC_ANALYSIS_MEASURE_CHOSEN:
      return heardAt(
        output,
        atEvent(firstEventOfMeasure(action.measureNumber, model), model),
      );
    case ActionType.HARMONIC_ANALYSIS_HYPOTHESIS_CHOSEN:
      return updated(
        withChosen(
          action.hypothesisId === model.chosenId
            ? undefined
            : action.hypothesisId,
          model,
        ),
      );
    case ActionType.HARMONIC_ANALYSIS_TENSION_CHOSEN:
      return updated(
        inspecting({ kind: "Tension", eventIndex: action.eventIndex }, model),
      );
    case ActionType.HARMONIC_ANALYSIS_EXPECTATION_CHOSEN:
      return updated(
        inspecting(
          { kind: "Expectation", expectationId: action.expectationId },
          model,
        ),
      );
    case ActionType.HARMONIC_ANALYSIS_EXPERT_LABEL_CHOSEN:
      return updated(
        inspecting(
          {
            kind: "Expert",
            expert: action.expert,
            row: action.row,
            start: action.start,
          },
          model,
        ),
      );
    case ActionType.HARMONIC_ANALYSIS_PASSAGE_LOADED:
      return model.prepared?.kind === "Loading" &&
        model.prepared.opened.kind === "Passage"
        ? updated(
            analysing(
              model.prepared.opened,
              action.passage.steps.length,
              model,
            ),
            analysePassage(action.passage),
          )
        : updated(model);
    case ActionType.HARMONIC_ANALYSIS_PIECE_SCORE_READ:
      return pieceScoreRead(action.pieceId, action.score, model);
    case ActionType.HARMONIC_ANALYSIS_PASSAGE_PROGRESSED:
      return updated(progressed(action.name, action.soFar, model));
    case ActionType.HARMONIC_ANALYSIS_PASSAGE_ANALYSED:
      return updated(
        analysed(action.name, action.analysis, action.seconds, model),
      );
    case ActionType.HARMONIC_ANALYSIS_PASSAGE_FAILED: {
      const { prepared } = model;
      return prepared !== undefined &&
        prepared.kind !== "Ready" &&
        nameOf(prepared.opened) === action.name
        ? updated({
            ...model,
            prepared: {
              kind: "Failed",
              opened: prepared.opened,
              reason: action.reason,
            },
          })
        : updated(model);
    }
    case ActionType.HARMONIC_ANALYSIS_STEPS_PLACED:
      return updated({
        ...model,
        placement: { lefts: action.lefts, width: action.width },
        drawn: undefined,
      });
    case ActionType.HARMONIC_ANALYSIS_STRETCH_DRAWN:
      return updated(
        atEvent(model.eventIndex, {
          ...model,
          drawn: { left: action.left, right: action.right },
        }),
      );
    case ActionType.HARMONIC_ANALYSIS_SCORE_LOADED:
      return updated({ ...model, notesStruck: notesStruckAt(action.steps) });
    case ActionType.HARMONIC_ANALYSIS_SOUND_SET:
      return updated({ ...model, playsNotes: action.isOn });
    case ActionType.HARMONIC_ANALYSIS_TENSION_AND_NEXT_ROWS_SET:
      return updated(withTensionAndNextRows(action.isOn, model));
    case ActionType.HARMONIC_ANALYSIS_EXPLANATION_CHOSEN:
      return updated({ ...model, explanation: toggled(action, model) });
    case ActionType.HARMONIC_ANALYSIS_EXPLANATION_CLOSED:
      return updated({ ...model, explanation: undefined });
    case ActionType.HARMONIC_ANALYSIS_ALL_CHANGES_SHOWN:
      return updated({ ...model, showsAllChanges: true });
    case ActionType.HARMONIC_ANALYSIS_CHORD_GROUP_TOGGLED:
      return updated({
        ...model,
        openChordGroup: toggledGroup(model.openChordGroup, action.readingIds),
      });
    case ActionType.HARMONIC_ANALYSIS_ROW_TOGGLED:
      return updated({
        ...model,
        rowsOpened: toggledLayer(model.rowsOpened, action.layer),
      });
    case ActionType.HARMONIC_ANALYSIS_SHORT_WINDOW_CHANGED:
      return updated({ ...model, isWindowShort: action.matches });
    case ActionType.HARMONIC_ANALYSIS_READING_POINTED:
      return updated({ ...model, pointedId: action.hypothesisId });
    case ActionType.HARMONIC_ANALYSIS_CHORD_GROUP_ALL_SHOWN:
      return updated({
        ...model,
        openChordGroup: model.openChordGroup && {
          ...model.openChordGroup,
          showsAll: true,
        },
      });
    default:
      return updated(model);
  }
}

/**
 * A window shorter than this, such as a laptop's, shows fewer rows of bars in each row of readings, so that every row fits under the score.
 * The stylesheet gives such a window a smaller header at the same height.
 */
export const SHORT_WINDOW = "(height < 960px)";

/** The arrow keys step through the events, and the rows of readings fold further in a short window. */
export const subscriptions: readonly Subscription[] = [
  {
    type: "mediaQuery",
    query: SHORT_WINDOW,
    actionType: ActionType.HARMONIC_ANALYSIS_SHORT_WINDOW_CHANGED,
  },
  {
    type: "keyDown",
    key: "ArrowLeft",
    action: actions.harmonicAnalysisSteppedBack(),
  },
  {
    type: "keyDown",
    key: "ArrowRight",
    action: actions.harmonicAnalysisSteppedForward(),
  },
];

/** The page following the way of hearing that takes the chosen reading, with the rows that way of hearing needs at the cursor. */
function withChosen(chosenId: string | undefined, model: Model): Model {
  return {
    ...model,
    explanation: undefined,
    inspected: undefined,
    chosenId,
    rowsKept: rowsKeptAt(
      analysisOf(model),
      model.eventIndex,
      chosenId,
      noRowsKept,
      stretchInView(model),
    ),
  };
}

/** The page with the notes under its cursor sounded, when it has any and the sound is on. Nothing begins at the end of the music. */
function heardAt(output: SoundOutput, model: Model): Update<Model> {
  const analysis = analysisOf(model);
  const step = scoreStepOf(analysis, model.eventIndex);
  const isEnd = isEndOf(analysis, model.eventIndex);
  const notes = (!isEnd && model.notesStruck[step]) || [];
  return model.playsNotes && notes.length > 0
    ? updated(model, SoundEffect.playNotes(output, notes))
    : updated(model);
}

/** The page with the tension and next note rows shown or hidden; a note's tension, which only the row leads to, leaves the closer look with it. */
function withTensionAndNextRows(isOn: boolean, model: Model): Model {
  const dropsTension = !isOn && model.inspected?.kind === "Tension";
  return {
    ...model,
    showsTensionAndNextRows: isOn,
    inspected: dropsTension ? undefined : model.inspected,
  };
}

/** The page showing in the closer look what was chosen, unless it shows it already. */
function inspecting(chosen: Inspected, model: Model): Model {
  return {
    ...model,
    explanation: undefined,
    inspected: equals(chosen, model.inspected) ? undefined : chosen,
  };
}

/** The layers opened, with the given one opened if it was not, or folded again if it was. */
function toggledLayer(
  opened: ReadonlySet<Layer>,
  layer: Layer,
): ReadonlySet<Layer> {
  const toggled = new Set(opened);
  if (opened.has(layer)) toggled.delete(layer);
  else toggled.add(layer);
  return toggled;
}

/** The explanation asked for, unless it is the one already open by the same element. */
function toggled(chosen: Explanation, model: Model): Explanation | undefined {
  const explanation = {
    topic: chosen.topic,
    anchor: chosen.anchor,
    viewport: chosen.viewport,
  };
  return equals(explanation, model.explanation) ? undefined : explanation;
}

/** The page showing the other analysis of the same passage at the same event, with nothing chosen from the one before. */
function withSource(source: Source, model: Model): Model {
  return atEvent(model.eventIndex, {
    ...model,
    source,
    rowsKept: noRowsKept,
    chosenId: undefined,
    inspected: undefined,
    openChordGroup: undefined,
  });
}

/** The page working out the analysis of the piece whose score was read, as the piece is written. */
function pieceScoreRead(
  pieceId: string,
  score: PieceScore,
  model: Model,
): Update<Model> {
  const { prepared } = model;
  if (
    prepared?.kind !== "Loading" ||
    prepared.opened.kind !== "Piece" ||
    prepared.opened.piece.id !== pieceId
  )
    return updated(model);
  const passage = piecePassageOf(prepared.opened.piece, score);
  return updated(
    {
      ...model,
      prepared: {
        kind: "Analysing",
        opened: prepared.opened,
        events: passage.steps.length,
        soFar: undefined,
      },
    },
    analysePassage(passage),
  );
}

function analysing(opened: Opened, events: number, model: Model): Model {
  return {
    ...model,
    prepared: {
      kind: "Analysing",
      opened,
      events,
      soFar: undefined,
    },
  };
}

/** The page showing more of the analysis, with the cursor where it was, or at the place asked for when this is the first of it shown. */
function progressed(name: string, soFar: Analysis, model: Model): Model {
  const { prepared } = model;
  if (prepared?.kind !== "Analysing" || nameOf(prepared.opened) !== name)
    return model;
  return shownMore(model, {
    ...model,
    prepared: { ...prepared, soFar },
  });
}

/** The page showing the whole analysis, with the cursor where it was, or at the place asked for when none of it was shown before. */
function analysed(
  name: string,
  analysis: Analysis,
  seconds: number,
  model: Model,
): Model {
  const { prepared } = model;
  if (prepared?.kind !== "Analysing" || nameOf(prepared.opened) !== name)
    return model;
  const { opened } = prepared;
  return shownMore(model, {
    ...model,
    prepared: { kind: "Ready", opened, analysis, seconds },
  });
}

/**
 * The page showing more of the analysis than before. The cursor goes where the passage opens while the analysis shown before had not reached it,
 * and otherwise stays where it was. Where the score drew its steps, and what of it was drawn, are forgotten when none of the analysis was shown before, since the score is then drawn.
 */
function shownMore(before: Model, after: Model): Model {
  const shown = analysisOf(before).events;
  if (shown.length === 0)
    return atOpening({
      ...after,
      placement: undefined,
      drawn: undefined,
      rowsKept: noRowsKept,
    });
  const latest = shown.at(-1)?.onset ?? 0;
  return latest < openingTimeOf(before) - TOLERANCE
    ? atOpening(after)
    : atEvent(after.eventIndex, after);
}

/** The page with the cursor where the passage opens: on the note heard at the measure and beat of a prepared passage's place, or on the first. */
function atOpening(model: Model): Model {
  const time = openingTimeOf(model);
  const heard = analysisOf(model).events.filter(
    (event) => event.onset <= time + TOLERANCE,
  ).length;
  return atEvent(Math.max(0, heard - 1), model);
}

/** The time at which the passage opens: that of the place asked for in a prepared passage, or its beginning. */
function openingTimeOf(model: Model): number {
  const opened = model.prepared?.opened;
  const place = opened?.kind === "Passage" ? opened.place : undefined;
  return place?.measure === undefined
    ? 0
    : timeOf(analysisOf(model), place.measure, place.beat ?? 1);
}

const TOLERANCE = 1 / 1024;

/** The page at the event. The tension of a note not heard yet there is no longer shown. */
function atEvent(eventIndex: number, model: Model): Model {
  const at = clamp(0, analysisOf(model).events.length - 1, eventIndex);
  const { inspected } = model;
  const isUnheard = inspected?.kind === "Tension" && inspected.eventIndex > at;
  return {
    ...model,
    explanation: undefined,
    showsAllChanges: false,
    inspected: isUnheard ? undefined : inspected,
    eventIndex: at,
    rowsKept: isInView(at, model)
      ? rowsKeptAt(
          analysisOf(model),
          at,
          model.chosenId,
          model.rowsKept,
          stretchInView(model),
        )
      : noRowsKept,
  };
}

/**
 * Whether the event lies in the part of the score drawn, or the page does not know that part yet.
 * The rows keep their height while the cursor moves within that part. When it moves elsewhere they start afresh,
 * so that a busy place visited earlier does not push the rows of the others out of view, and they are counted again once the score says what it drew there.
 */
function isInView(eventIndex: number, model: Model): boolean {
  const stretch = stretchInView(model);
  if (stretch === undefined) return true;
  const { from, to } = eventsIn(analysisOf(model), stretch);
  return from <= eventIndex && eventIndex < to;
}

/** The first event of the measure, or, for a measure after all the events worked out so far, the last of them. */
function firstEventOfMeasure(measureNumber: number, model: Model): number {
  const analysis = analysisOf(model);
  const onsets = onsetsOf(analysis);
  const found = firstEventFrom(onsets, timeOf(analysis, measureNumber, 1));
  const onset = onsets[found];
  if (onset !== undefined && measureOf(analysis, onset) === measureNumber)
    return found;
  const last = onsets.at(-1);
  const lastMeasure = last === undefined ? 0 : measureOf(analysis, last);
  return measureNumber > lastMeasure ? onsets.length - 1 : 0;
}
