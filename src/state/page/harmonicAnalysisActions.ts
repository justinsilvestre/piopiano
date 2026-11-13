import { ActionType } from "#state/app/actionType.ts";
import type { Term } from "#state/harmonicAnalysis/glossary.ts";
import type { HeardAs } from "#state/page/harmonicAnalysisReadings.ts";
import type { Step } from "#state/score/step.ts";

/** The actions of the harmonic analysis page. */
export const harmonicAnalysisActions = {
  harmonicAnalysisSteppedBack: () =>
    ({ type: ActionType.HARMONIC_ANALYSIS_STEPPED_BACK }) as const,
  harmonicAnalysisSteppedForward: () =>
    ({ type: ActionType.HARMONIC_ANALYSIS_STEPPED_FORWARD }) as const,
  harmonicAnalysisEventChosen: (eventIndex: number) =>
    ({ type: ActionType.HARMONIC_ANALYSIS_EVENT_CHOSEN, eventIndex }) as const,
  harmonicAnalysisMeasureChosen: (measureNumber: number) =>
    ({
      type: ActionType.HARMONIC_ANALYSIS_MEASURE_CHOSEN,
      measureNumber,
    }) as const,
  /** Choosing the hypothesis that is already chosen lets go of it. */
  harmonicAnalysisHypothesisChosen: (hypothesisId: string) =>
    ({
      type: ActionType.HARMONIC_ANALYSIS_HYPOTHESIS_CHOSEN,
      hypothesisId,
    }) as const,
  harmonicAnalysisReadingChosen: (heardAs: HeardAs) =>
    ({ type: ActionType.HARMONIC_ANALYSIS_READING_CHOSEN, heardAs }) as const,
  harmonicAnalysisStepsPlaced: (lefts: readonly number[], width: number) =>
    ({
      type: ActionType.HARMONIC_ANALYSIS_STEPS_PLACED,
      lefts,
      width,
    }) as const,
  harmonicAnalysisScoreLoaded: (steps: readonly Step[]) =>
    ({ type: ActionType.HARMONIC_ANALYSIS_SCORE_LOADED, steps }) as const,
  harmonicAnalysisSoundSet: (isOn: boolean) =>
    ({ type: ActionType.HARMONIC_ANALYSIS_SOUND_SET, isOn }) as const,
  /** Choosing the term that is already explained puts its explanation away. */
  harmonicAnalysisTermChosen: (term: Term) =>
    ({ type: ActionType.HARMONIC_ANALYSIS_TERM_CHOSEN, term }) as const,
};

export type HarmonicAnalysisAction = ReturnType<
  (typeof harmonicAnalysisActions)[keyof typeof harmonicAnalysisActions]
>;

export const isHarmonicAnalysisAction = (action: {
  type: string;
}): action is HarmonicAnalysisAction =>
  action.type.startsWith("harmonicAnalysis/");
