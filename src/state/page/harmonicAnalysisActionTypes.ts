export const harmonicAnalysisActionTypes = {
  HARMONIC_ANALYSIS_STEPPED_BACK: "harmonicAnalysis/steppedBack",
  HARMONIC_ANALYSIS_SOURCE_CHOSEN: "harmonicAnalysis/sourceChosen",
  HARMONIC_ANALYSIS_STEPPED_FORWARD: "harmonicAnalysis/steppedForward",
  HARMONIC_ANALYSIS_EVENT_CHOSEN: "harmonicAnalysis/eventChosen",
  HARMONIC_ANALYSIS_MEASURE_CHOSEN: "harmonicAnalysis/measureChosen",
  HARMONIC_ANALYSIS_HYPOTHESIS_CHOSEN: "harmonicAnalysis/hypothesisChosen",
  HARMONIC_ANALYSIS_INTERPRETATION_CHOSEN:
    "harmonicAnalysis/interpretationChosen",
  HARMONIC_ANALYSIS_STEPS_PLACED: "harmonicAnalysis/stepsPlaced",
  HARMONIC_ANALYSIS_SCORE_LOADED: "harmonicAnalysis/scoreLoaded",
  HARMONIC_ANALYSIS_SOUND_SET: "harmonicAnalysis/soundSet",
  HARMONIC_ANALYSIS_WHOLE_PASSAGE_SET: "harmonicAnalysis/wholePassageSet",
  HARMONIC_ANALYSIS_EXPLANATION_CHOSEN: "harmonicAnalysis/explanationChosen",
  HARMONIC_ANALYSIS_EXPLANATION_CLOSED: "harmonicAnalysis/explanationClosed",
  HARMONIC_ANALYSIS_ALL_CHANGES_SHOWN: "harmonicAnalysis/allChangesShown",
} as const;
