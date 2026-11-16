/**
 * The harmonic analysis page: a passage's score with the analysis of it beneath,
 * stepped through one musical event at a time, each sounded as the cursor reaches it.
 * It shows one passage, analysed either by hand or by the analysis engine. The view is in `HarmonicAnalysisView.tsx`.
 */
import { clamp } from "#core/basics.ts";
import { equals } from "#core/equals.ts";
import { ActionType } from "#state/app/actionType.ts";
import { type AppAction, actions } from "#state/app/appAction.ts";
import type { Subscription } from "#state/app/subscription.ts";
import { type Update, updated } from "#state/app/updated.ts";
import * as SoundEffect from "#state/effects/soundEffects.ts";
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import { clementiSonatina } from "#state/harmonicAnalysis/clementiSonatina.ts";
import { engineClementiSonatina } from "#state/harmonicAnalysis/engineClementiSonatina.ts";
import { measureOf } from "#state/harmonicAnalysis/position.ts";
import type { Explanation } from "#state/page/harmonicAnalysisExplanation.ts";
import type { HeardAs } from "#state/page/harmonicAnalysisInterpretations.ts";
import { notesStruckAt } from "#state/page/harmonicAnalysisSound.ts";
import type { ScheduledNote } from "#state/score/schedule.ts";
import type { SoundOutput } from "#state/settings.ts";

/** Who made the analysis shown: written by hand as a reference, or worked out from the notes by the analysis engine. */
export type Source = "HandWritten" | "Engine";

/** The score's zoom, in percent, when the passage is not fitted to its box. */
export const USUAL_ZOOM = 70;
const SMALLEST_ZOOM = 30;

export function analysisOf(model: Model): Analysis {
  return model.source === "Engine"
    ? engineClementiSonatina()
    : clementiSonatina;
}

export type Model = Readonly<{
  source: Source;
  /** The latest event heard. Everything shown is what the analysis held after it. */
  eventIndex: number;
  /** The hypothesis whose details are shown, which may be one not proposed yet at the current event. */
  chosenId: string | undefined;
  /** Which way of hearing the whole passage the timeline brings out. */
  heardAs: HeardAs;
  /** Where the score drew its steps, once it has. */
  placement: Placement | undefined;
  /** The zoom at which the whole passage fits its box while the user asks to see it whole, and undefined at the usual zoom. */
  passageZoom: number | undefined;
  /** The width of the box the passage is to fit, in pixels, while the user asks to see it whole. */
  passageBoxWidth: number | undefined;
  /** The notes that begin at each event, once the score has loaded. */
  notesStruck: readonly (readonly ScheduledNote[])[];
  /** Whether moving the cursor sounds the notes it lands on. */
  playsNotes: boolean;
  /** The explanation open in a popover, which closes whenever the cursor or what the timeline brings out changes. */
  explanation: Explanation | undefined;
  /** Whether the changes the current note made to less likely readings are all listed, rather than the first few; it goes back to the first few at each note. */
  showsAllChanges: boolean;
}>;

/** The horizontal position of each step of the score and the score's width, in pixels. */
export type Placement = Readonly<{ lefts: readonly number[]; width: number }>;

export const init: Model = {
  source: "HandWritten",
  eventIndex: 0,
  chosenId: undefined,
  heardAs: { kind: "Everything" },
  placement: undefined,
  passageZoom: undefined,
  passageBoxWidth: undefined,
  notesStruck: [],
  playsNotes: true,
  explanation: undefined,
  showsAllChanges: false,
};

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
      return updated({
        ...model,
        explanation: undefined,
        chosenId:
          action.hypothesisId === model.chosenId
            ? undefined
            : action.hypothesisId,
      });
    case ActionType.HARMONIC_ANALYSIS_INTERPRETATION_CHOSEN:
      return updated({
        ...model,
        heardAs: action.heardAs,
        explanation: undefined,
      });
    case ActionType.HARMONIC_ANALYSIS_STEPS_PLACED:
      return updated(
        withPassageFitted("ShrinkOnly", {
          ...model,
          placement: { lefts: action.lefts, width: action.width },
        }),
      );
    case ActionType.HARMONIC_ANALYSIS_SCORE_LOADED:
      return updated({ ...model, notesStruck: notesStruckAt(action.steps) });
    case ActionType.HARMONIC_ANALYSIS_SOUND_SET:
      return updated({ ...model, playsNotes: action.isOn });
    case ActionType.HARMONIC_ANALYSIS_WHOLE_PASSAGE_SET:
      return updated(
        withPassageFitted("Freely", {
          ...model,
          passageBoxWidth: action.isOn ? action.boxWidth : undefined,
        }),
      );
    case ActionType.HARMONIC_ANALYSIS_EXPLANATION_CHOSEN:
      return updated({ ...model, explanation: toggled(action, model) });
    case ActionType.HARMONIC_ANALYSIS_EXPLANATION_CLOSED:
      return updated({ ...model, explanation: undefined });
    case ActionType.HARMONIC_ANALYSIS_ALL_CHANGES_SHOWN:
      return updated({ ...model, showsAllChanges: true });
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
    chosenId: undefined,
    heardAs: init.heardAs,
  });
}

/**
 * The page with the score zoomed to fit the box the passage is to fit, or back at the usual zoom when there is none.
 * It waits until the score has reported its width. A score that has only just been drawn is shrunk if it came out wider than its box,
 * but not enlarged, so that it settles. Where the steps were placed is forgotten if the zoom changes, since the score is then drawn again.
 */
function withPassageFitted(how: "Freely" | "ShrinkOnly", model: Model): Model {
  const { passageBoxWidth: boxWidth, placement } = model;
  if (boxWidth !== undefined && placement === undefined) return model;
  const zoom = model.passageZoom ?? USUAL_ZOOM;
  const fitted = Math.floor((zoom * (boxWidth ?? 0)) / (placement?.width ?? 1));
  const highest = how === "Freely" ? USUAL_ZOOM : zoom;
  const passageZoom =
    boxWidth === undefined ? undefined : clamp(SMALLEST_ZOOM, highest, fitted);
  return {
    ...model,
    passageZoom,
    placement: (passageZoom ?? USUAL_ZOOM) === zoom ? placement : undefined,
  };
}

function atEvent(eventIndex: number, model: Model): Model {
  return {
    ...model,
    explanation: undefined,
    showsAllChanges: false,
    eventIndex: clamp(0, analysisOf(model).events.length - 1, eventIndex),
  };
}

function firstEventOfMeasure(measureNumber: number, model: Model): number {
  const analysis = analysisOf(model);
  const found = analysis.events.findIndex(
    (event) => measureOf(analysis, event.onset) === measureNumber,
  );
  return found === -1 ? 0 : found;
}
