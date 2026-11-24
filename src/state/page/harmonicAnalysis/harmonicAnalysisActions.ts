import { ActionType } from "#state/app/actionType.ts";
import type { Layer } from "#state/harmonicAnalysis/analysis.ts";
import type {
  Rect,
  Topic,
  Viewport,
} from "#state/page/harmonicAnalysis/explanation.ts";
import type { Source } from "#state/page/harmonicAnalysis/harmonicAnalysis.ts";
import type { Step } from "#state/score/step.ts";

/** The actions of the harmonic analysis page. */
export const harmonicAnalysisActions = {
  harmonicAnalysisSourceChosen: (source: Source) =>
    ({ type: ActionType.HARMONIC_ANALYSIS_SOURCE_CHOSEN, source }) as const,
  harmonicAnalysisAllChangesShown: () =>
    ({ type: ActionType.HARMONIC_ANALYSIS_ALL_CHANGES_SHOWN }) as const,
  /** Opens the group of rival chord readings that holds the readings given, or closes it if it is open. */
  harmonicAnalysisChordGroupToggled: (readingIds: readonly string[]) =>
    ({
      type: ActionType.HARMONIC_ANALYSIS_CHORD_GROUP_TOGGLED,
      readingIds,
    }) as const,
  /** Opens a row of readings folded to its top rows, or folds it again. */
  harmonicAnalysisRowToggled: (layer: Layer) =>
    ({ type: ActionType.HARMONIC_ANALYSIS_ROW_TOGGLED, layer }) as const,
  /** Says whether the window has become too short for every row of readings to show its top three rows of bars, or tall enough again. */
  harmonicAnalysisShortWindowChanged: (matches: boolean) =>
    ({
      type: ActionType.HARMONIC_ANALYSIS_SHORT_WINDOW_CHANGED,
      matches,
    }) as const,
  harmonicAnalysisChordGroupAllShown: () =>
    ({ type: ActionType.HARMONIC_ANALYSIS_CHORD_GROUP_ALL_SHOWN }) as const,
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
  /** Says which reading's bar is pointed at, or that the pointer has left it. */
  harmonicAnalysisReadingPointed: (hypothesisId: string | undefined) =>
    ({
      type: ActionType.HARMONIC_ANALYSIS_READING_POINTED,
      hypothesisId,
    }) as const,
  /** Choosing the note whose tension is already shown lets go of it. */
  harmonicAnalysisTensionChosen: (eventIndex: number) =>
    ({
      type: ActionType.HARMONIC_ANALYSIS_TENSION_CHOSEN,
      eventIndex,
    }) as const,
  /** Choosing the expectation that is already shown lets go of it. */
  harmonicAnalysisExpectationChosen: (expectationId: string) =>
    ({
      type: ActionType.HARMONIC_ANALYSIS_EXPECTATION_CHOSEN,
      expectationId,
    }) as const,
  /** Chooses the bar of an expert's row that begins at `start`; choosing the bar already shown lets go of it. */
  harmonicAnalysisExpertLabelChosen: (
    expert: string,
    row: "Chords" | "Key",
    start: number,
  ) =>
    ({
      type: ActionType.HARMONIC_ANALYSIS_EXPERT_LABEL_CHOSEN,
      expert,
      row,
      start,
    }) as const,
  harmonicAnalysisStepsPlaced: (lefts: readonly number[], width: number) =>
    ({
      type: ActionType.HARMONIC_ANALYSIS_STEPS_PLACED,
      lefts,
      width,
    }) as const,
  /** `left` and `right` bound the part of the score drawn, in pixels from its left, as the steps are placed. */
  harmonicAnalysisStretchDrawn: (left: number, right: number) =>
    ({
      type: ActionType.HARMONIC_ANALYSIS_STRETCH_DRAWN,
      left,
      right,
    }) as const,
  harmonicAnalysisScoreLoaded: (steps: readonly Step[]) =>
    ({ type: ActionType.HARMONIC_ANALYSIS_SCORE_LOADED, steps }) as const,
  harmonicAnalysisSoundSet: (isOn: boolean) =>
    ({ type: ActionType.HARMONIC_ANALYSIS_SOUND_SET, isOn }) as const,
  harmonicAnalysisTensionAndNextRowsSet: (isOn: boolean) =>
    ({
      type: ActionType.HARMONIC_ANALYSIS_TENSION_AND_NEXT_ROWS_SET,
      isOn,
    }) as const,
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
