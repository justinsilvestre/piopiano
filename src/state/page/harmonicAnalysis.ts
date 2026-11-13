/**
 * The harmonic analysis page: a piece's score with the analysis of it beneath,
 * stepped through one musical event at a time, each sounded as the cursor reaches it.
 * It shows any piece of the library, or a prepared example with a hand-written analysis. The view is in `HarmonicAnalysisView.tsx`.
 */
import { clamp } from "#core/basics.ts";
import { equals } from "#core/equals.ts";
import { ActionType } from "#state/app/actionType.ts";
import { type AppAction, actions } from "#state/app/appAction.ts";
import type { Subscription } from "#state/app/subscription.ts";
import { type Update, updated } from "#state/app/updated.ts";
import * as SoundEffect from "#state/effects/soundEffects.ts";
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import { clementiSonatinaExample as example } from "#state/harmonicAnalysis/clementiSonatina.ts";
import { TOLERANCE } from "#state/harmonicAnalysis/position.ts";
import type { Explanation } from "#state/page/harmonicAnalysisExplanation.ts";
import type { HeardAs } from "#state/page/harmonicAnalysisReadings.ts";
import { withStretchInView } from "#state/page/harmonicAnalysisScore.ts";
import {
  notesStruckAt,
  struckByEvent,
} from "#state/page/harmonicAnalysisSound.ts";
import {
  drawnFrom,
  type Sheet,
  type Stretch,
  stretchAround,
  timesOf,
} from "#state/page/harmonicAnalysisStretch.ts";
import type { ScheduledNote } from "#state/score/schedule.ts";
import type { Session } from "#state/session.ts";

/** The page waits for a piece's notes to be read, or could not read them, or is open on an analysis. */
export type Model =
  | Readonly<{ kind: "Loading"; subject: Subject }>
  | Readonly<{ kind: "Unreadable"; subject: Subject }>
  | Open;

/** What is analysed: a piece of the library, or the prepared example, which has no piece. */
export type Subject = Readonly<{
  pieceId: string | undefined;
  title: string;
  composer: string;
  /** Which part of the music is analysed, when it is not all of it. */
  passage: string | undefined;
}>;

export type Open = Readonly<{
  kind: "Open";
  subject: Subject;
  analysis: Analysis;
  /** The notes that begin at each event. The example's are known once its score is drawn. */
  notesStruck: readonly (readonly ScheduledNote[])[];
  /** The latest event heard. Everything shown is what the analysis held after it. */
  eventIndex: number;
  /** The hypothesis whose details are shown, which may be one not proposed yet at the current event. */
  chosenId: string | undefined;
  /** Which way of hearing the music the timeline brings out. */
  heardAs: HeardAs;
  /** Whether moving the cursor sounds the notes it lands on. */
  playsNotes: boolean;
  /** The explanation open in a popover, which closes whenever the cursor or what the timeline brings out changes. */
  explanation: Explanation | undefined;
  /** The stretch of the score that is drawn, once its notation has arrived. */
  sheet: Sheet | undefined;
  /** The stretch asked for and still on its way, which the cursor's measure lies in when it has left the one drawn. */
  awaited: Stretch | undefined;
  /** Whether the notation of the stretch last asked for could not be made. */
  sheetFailed: boolean;
}>;

/** The page showing the prepared example, whose score is drawn whole. */
export const init: Model = {
  kind: "Open",
  subject: {
    pieceId: undefined,
    title: example.title,
    composer: example.composer,
    passage: example.passage,
  },
  analysis: example.analysis,
  notesStruck: [],
  eventIndex: 0,
  chosenId: undefined,
  heardAs: { kind: "Everything" },
  playsNotes: true,
  explanation: undefined,
  sheet: {
    stretch: stretchAround(0, example.analysis.measures.length),
    musicXml: example.musicXml,
    drawn: undefined,
  },
  awaited: undefined,
  sheetFailed: false,
};

/** The page showing the prepared example: as it is if it already shows it, so that the cursor keeps its place. */
export function showingExample(model: Model): Model {
  return model.subject.pieceId === undefined ? model : init;
}

export function update(
  session: Session,
  action: AppAction,
  model: Model,
): Update<Model> {
  if (model.kind !== "Open") return updated(model);
  switch (action.type) {
    case ActionType.HARMONIC_ANALYSIS_STEPPED_BACK:
      return movedTo(session, model.eventIndex - 1, model);
    case ActionType.HARMONIC_ANALYSIS_STEPPED_FORWARD:
      return movedTo(session, model.eventIndex + 1, model);
    case ActionType.HARMONIC_ANALYSIS_EVENT_CHOSEN:
      return movedTo(session, action.eventIndex, model);
    case ActionType.HARMONIC_ANALYSIS_MEASURE_CHOSEN:
      return movedTo(
        session,
        firstEventOfDrawnMeasure(action.position, model),
        model,
      );
    case ActionType.HARMONIC_ANALYSIS_HYPOTHESIS_CHOSEN:
      return updated({
        ...model,
        explanation: undefined,
        chosenId:
          action.hypothesisId === model.chosenId
            ? undefined
            : action.hypothesisId,
      });
    case ActionType.HARMONIC_ANALYSIS_READING_CHOSEN:
      return updated({
        ...model,
        heardAs: action.heardAs,
        explanation: undefined,
      });
    case ActionType.HARMONIC_ANALYSIS_STEPS_PLACED:
      return updated({
        ...model,
        sheet: model.sheet && {
          ...model.sheet,
          drawn: drawnFrom(
            model.analysis.measures,
            model.sheet.stretch,
            action.placed,
          ),
        },
      });
    case ActionType.HARMONIC_ANALYSIS_SCORE_LOADED:
      return updated(withDrawnSteps(action, model));
    case ActionType.HARMONIC_ANALYSIS_SOUND_SET:
      return updated({ ...model, playsNotes: action.isOn });
    case ActionType.HARMONIC_ANALYSIS_EXPLANATION_CHOSEN:
      return updated({ ...model, explanation: toggled(action, model) });
    case ActionType.HARMONIC_ANALYSIS_EXPLANATION_CLOSED:
      return updated({ ...model, explanation: undefined });
    default:
      return updated(model);
  }
}

/** The arrow keys step through the events. */
export const subscriptions: readonly Subscription[] = [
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

/** Moves the cursor to an event, sounds its notes if the sound is on, and asks for the stretch around it if another is drawn. */
function movedTo(
  session: Session,
  eventIndex: number,
  model: Open,
): Update<Model> {
  const [page, effects] = withStretchInView(session, {
    ...model,
    explanation: undefined,
    eventIndex: clamp(0, model.analysis.events.length - 1, eventIndex),
  });
  const notes =
    page.kind === "Open" ? (page.notesStruck[page.eventIndex] ?? []) : [];
  const { soundOutput } = session.data.settings;
  return model.playsNotes && notes.length > 0
    ? updated(page, SoundEffect.playNotes(soundOutput, notes), ...effects)
    : updated(page, ...effects);
}

/**
 * The example has no notes of its own to sound, so it takes them from the steps of its drawn score.
 * A piece's notes are known from the piece itself.
 */
function withDrawnSteps(
  { steps }: Extract<AppAction, { type: "harmonicAnalysis/scoreLoaded" }>,
  model: Open,
): Open {
  if (model.sheet === undefined || model.subject.pieceId !== undefined)
    return model;
  const { analysis, sheet } = model;
  const times = timesOf(analysis.measures, sheet.stretch, steps);
  return {
    ...model,
    notesStruck: struckByEvent(analysis, times, notesStruckAt(steps)),
  };
}

/** The explanation asked for, unless it is the one already open by the same element. */
function toggled(chosen: Explanation, model: Open): Explanation | undefined {
  const explanation = {
    topic: chosen.topic,
    anchor: chosen.anchor,
    viewport: chosen.viewport,
  };
  return equals(explanation, model.explanation) ? undefined : explanation;
}

/** The first event in or after a measure of the drawn stretch, given the measure's position in the stretch, from 0. */
function firstEventOfDrawnMeasure(position: number, model: Open): number {
  const { measures, events } = model.analysis;
  const first = model.sheet?.stretch.firstMeasure ?? 0;
  const start = measures[first + position]?.start ?? 0;
  const found = events.findIndex((event) => event.onset >= start - TOLERANCE);
  return found === -1 ? events.length - 1 : found;
}
