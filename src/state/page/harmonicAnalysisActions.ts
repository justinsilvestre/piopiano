import { ActionType } from "#state/app/actionType.ts";
import type {
  Rect,
  Topic,
  Viewport,
} from "#state/page/harmonicAnalysisExplanation.ts";
import type { HeardAs } from "#state/page/harmonicAnalysisReadings.ts";
import type { Placed } from "#state/page/harmonicAnalysisStretch.ts";
import type { Step } from "#state/score/step.ts";

/** The actions of the harmonic analysis page. */
export const harmonicAnalysisActions = {
  harmonicAnalysisSteppedBack: () =>
    ({ type: ActionType.HARMONIC_ANALYSIS_STEPPED_BACK }) as const,
  harmonicAnalysisSteppedForward: () =>
    ({ type: ActionType.HARMONIC_ANALYSIS_STEPPED_FORWARD }) as const,
  harmonicAnalysisEventChosen: (eventIndex: number) =>
    ({ type: ActionType.HARMONIC_ANALYSIS_EVENT_CHOSEN, eventIndex }) as const,
  /** A measure of the drawn stretch was chosen, given by its position in the stretch, from 0. */
  harmonicAnalysisMeasureChosen: (position: number) =>
    ({
      type: ActionType.HARMONIC_ANALYSIS_MEASURE_CHOSEN,
      position,
    }) as const,
  /** Choosing the hypothesis that is already chosen lets go of it. */
  harmonicAnalysisHypothesisChosen: (hypothesisId: string) =>
    ({
      type: ActionType.HARMONIC_ANALYSIS_HYPOTHESIS_CHOSEN,
      hypothesisId,
    }) as const,
  harmonicAnalysisReadingChosen: (heardAs: HeardAs) =>
    ({ type: ActionType.HARMONIC_ANALYSIS_READING_CHOSEN, heardAs }) as const,
  harmonicAnalysisStepsPlaced: (placed: Placed) =>
    ({ type: ActionType.HARMONIC_ANALYSIS_STEPS_PLACED, placed }) as const,
  harmonicAnalysisScoreLoaded: (steps: readonly Step[]) =>
    ({ type: ActionType.HARMONIC_ANALYSIS_SCORE_LOADED, steps }) as const,
  harmonicAnalysisSoundSet: (isOn: boolean) =>
    ({ type: ActionType.HARMONIC_ANALYSIS_SOUND_SET, isOn }) as const,
  /** Choosing again the element whose explanation is open closes it. */
  harmonicAnalysisExplanationChosen: (
    topic: Topic,
    anchor: Rect,
    viewport: Viewport,
  ) =>
    ({
      type: ActionType.HARMONIC_ANALYSIS_EXPLANATION_CHOSEN,
      topic,
      anchor,
      viewport,
    }) as const,
  harmonicAnalysisExplanationClosed: () =>
    ({ type: ActionType.HARMONIC_ANALYSIS_EXPLANATION_CLOSED }) as const,
};

export type HarmonicAnalysisAction = ReturnType<
  (typeof harmonicAnalysisActions)[keyof typeof harmonicAnalysisActions]
>;

export const isHarmonicAnalysisAction = (action: {
  type: string;
}): action is HarmonicAnalysisAction =>
  action.type.startsWith("harmonicAnalysis/");
