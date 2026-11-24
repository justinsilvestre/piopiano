import { appActionTypes } from "#state/app/appActionTypes.ts";
import type { Merged } from "#state/app/merged.ts";
import { analysisPassageActionTypes } from "#state/effects/analysisPassageActionTypes.ts";
import { assistantActionTypes } from "#state/effects/assistantActionTypes.ts";
import { builtInActionTypes } from "#state/effects/builtInActionTypes.ts";
import { fileActionTypes } from "#state/effects/fileActionTypes.ts";
import { midiActionTypes } from "#state/effects/midiActionTypes.ts";
import { scoreActionTypes } from "#state/effects/scoreActionTypes.ts";
import { soundActionTypes } from "#state/effects/soundActionTypes.ts";
import { storageActionTypes } from "#state/effects/storageActionTypes.ts";
import { collectionActionTypes } from "#state/page/collectionActionTypes.ts";
import { exerciseActionTypes } from "#state/page/exerciseActionTypes.ts";
import { exerciseSamplesActionTypes } from "#state/page/exerciseSamplesActionTypes.ts";
import { harmonicAnalysisActionTypes } from "#state/page/harmonicAnalysis/harmonicAnalysisActionTypes.ts";
import { headerActionTypes } from "#state/page/headerActionTypes.ts";
import { homeActionTypes } from "#state/page/homeActionTypes.ts";
import { libraryActionTypes } from "#state/page/libraryActionTypes.ts";
import { libraryDetailsActionTypes } from "#state/page/libraryDetailsActionTypes.ts";
import { libraryFiltersActionTypes } from "#state/page/libraryFiltersActionTypes.ts";
import { ownPiecesActionTypes } from "#state/page/ownPiecesActionTypes.ts";
import { pieceActionTypes } from "#state/page/pieceActionTypes.ts";
import { scalesActionTypes } from "#state/page/scalesActionTypes.ts";
import { scalesExerciseActionTypes } from "#state/page/scalesExerciseActionTypes.ts";
import { scalesSamplesActionTypes } from "#state/page/scalesSamplesActionTypes.ts";
import { settingsActionTypes } from "#state/page/settingsActionTypes.ts";
import { settingsAssistantActionTypes } from "#state/page/settingsAssistantActionTypes.ts";
import { sightReadingActionTypes } from "#state/page/sightReadingActionTypes.ts";
import { instrumentBadgeActionTypes } from "#state/ui/instrumentBadgeActionTypes.ts";

/** Each feature's part of `ActionType`, for the test that checks no name or value is declared twice. */
export const featureActionTypes = [
  appActionTypes,
  analysisPassageActionTypes,
  assistantActionTypes,
  builtInActionTypes,
  fileActionTypes,
  midiActionTypes,
  scoreActionTypes,
  soundActionTypes,
  storageActionTypes,
  collectionActionTypes,
  exerciseActionTypes,
  exerciseSamplesActionTypes,
  harmonicAnalysisActionTypes,
  headerActionTypes,
  homeActionTypes,
  instrumentBadgeActionTypes,
  libraryActionTypes,
  libraryDetailsActionTypes,
  libraryFiltersActionTypes,
  ownPiecesActionTypes,
  pieceActionTypes,
  scalesActionTypes,
  scalesExerciseActionTypes,
  scalesSamplesActionTypes,
  settingsActionTypes,
  settingsAssistantActionTypes,
  sightReadingActionTypes,
] as const;

/** Every action type of the app, by name. */
export const ActionType = Object.assign({}, ...featureActionTypes) as Merged<
  typeof featureActionTypes
>;

/** The type string of any of the app's actions. */
export type ActionType = (typeof ActionType)[keyof typeof ActionType];
