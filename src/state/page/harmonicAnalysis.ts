/**
 * The harmonic analysis page: a passage's score with the analysis of it beneath,
 * stepped through one musical event at a time, each sounded as the cursor reaches it.
 * For now it shows one hand-written analysis. The view is in `HarmonicAnalysisView.tsx`.
 */
import { clamp } from "#core/basics.ts";
import { ActionType } from "#state/app/actionType.ts";
import { type AppAction, actions } from "#state/app/appAction.ts";
import type { Subscription } from "#state/app/subscription.ts";
import { type Update, updated } from "#state/app/updated.ts";
import * as SoundEffect from "#state/effects/soundEffects.ts";
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import { clementiSonatina } from "#state/harmonicAnalysis/clementiSonatina.ts";
import type { Term } from "#state/harmonicAnalysis/glossary.ts";
import { measureOf } from "#state/harmonicAnalysis/position.ts";
import type { HeardAs } from "#state/page/harmonicAnalysisReadings.ts";
import { notesStruckAt } from "#state/page/harmonicAnalysisSound.ts";
import type { ScheduledNote } from "#state/score/schedule.ts";
import type { SoundOutput } from "#state/settings.ts";

export const analysis: Analysis = clementiSonatina;

export type Model = Readonly<{
  /** The latest event heard. Everything shown is what the analysis held after it. */
  eventIndex: number;
  /** The hypothesis whose details are shown, which may be one not proposed yet at the current event. */
  chosenId: string | undefined;
  /** Which way of hearing the whole passage the timeline brings out. */
  heardAs: HeardAs;
  /** Where the score drew its steps, once it has. */
  placement: Placement | undefined;
  /** The notes that begin at each event, once the score has loaded. */
  notesStruck: readonly (readonly ScheduledNote[])[];
  /** Whether moving the cursor sounds the notes it lands on. */
  playsNotes: boolean;
  /** The term whose explanation is shown. */
  explainedTerm: Term | undefined;
}>;

/** The horizontal position of each step of the score and the score's width, in pixels. */
export type Placement = Readonly<{ lefts: readonly number[]; width: number }>;

export const init: Model = {
  eventIndex: 0,
  chosenId: undefined,
  heardAs: { kind: "Everything" },
  placement: undefined,
  notesStruck: [],
  playsNotes: true,
  explainedTerm: undefined,
};

export function update(
  output: SoundOutput,
  action: AppAction,
  model: Model,
): Update<Model> {
  switch (action.type) {
    case ActionType.HARMONIC_ANALYSIS_STEPPED_BACK:
      return heardAt(output, atEvent(model.eventIndex - 1, model));
    case ActionType.HARMONIC_ANALYSIS_STEPPED_FORWARD:
      return heardAt(output, atEvent(model.eventIndex + 1, model));
    case ActionType.HARMONIC_ANALYSIS_EVENT_CHOSEN:
      return heardAt(output, atEvent(action.eventIndex, model));
    case ActionType.HARMONIC_ANALYSIS_MEASURE_CHOSEN:
      return heardAt(
        output,
        atEvent(firstEventOfMeasure(action.measureNumber), model),
      );
    case ActionType.HARMONIC_ANALYSIS_HYPOTHESIS_CHOSEN:
      return updated({
        ...model,
        chosenId:
          action.hypothesisId === model.chosenId
            ? undefined
            : action.hypothesisId,
      });
    case ActionType.HARMONIC_ANALYSIS_READING_CHOSEN:
      return updated({ ...model, heardAs: action.heardAs });
    case ActionType.HARMONIC_ANALYSIS_STEPS_PLACED:
      return updated({
        ...model,
        placement: { lefts: action.lefts, width: action.width },
      });
    case ActionType.HARMONIC_ANALYSIS_SCORE_LOADED:
      return updated({ ...model, notesStruck: notesStruckAt(action.steps) });
    case ActionType.HARMONIC_ANALYSIS_SOUND_SET:
      return updated({ ...model, playsNotes: action.isOn });
    case ActionType.HARMONIC_ANALYSIS_TERM_CHOSEN:
      return updated({
        ...model,
        explainedTerm:
          action.term === model.explainedTerm ? undefined : action.term,
      });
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

/** The page with the notes under its cursor sounded, when it has any and the sound is on. */
function heardAt(output: SoundOutput, model: Model): Update<Model> {
  const notes = model.notesStruck[model.eventIndex] ?? [];
  return model.playsNotes && notes.length > 0
    ? updated(model, SoundEffect.playNotes(output, notes))
    : updated(model);
}

function atEvent(eventIndex: number, model: Model): Model {
  return {
    ...model,
    eventIndex: clamp(0, analysis.events.length - 1, eventIndex),
  };
}

function firstEventOfMeasure(measureNumber: number): number {
  const found = analysis.events.findIndex(
    (event) => measureOf(analysis, event.onset) === measureNumber,
  );
  return found === -1 ? 0 : found;
}
