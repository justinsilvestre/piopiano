import type { Action } from "redux";
import { ActionType } from "#state/app/actionType.ts";
import { type AppOwnAction, appActions } from "#state/app/appActions.ts";
import type { Merged } from "#state/app/merged.ts";
import {
  type AnalysisPassageAction,
  analysisPassageActions,
} from "#state/effects/analysisPassageActions.ts";
import {
  type AssistantAction,
  assistantActions,
} from "#state/effects/assistantActions.ts";
import {
  type BuiltInAction,
  builtInActions,
} from "#state/effects/builtInActions.ts";
import { type FileAction, fileActions } from "#state/effects/fileActions.ts";
import { type MidiAction, midiActions } from "#state/effects/midiActions.ts";
import { type ScoreAction, scoreActions } from "#state/effects/scoreActions.ts";
import { type SoundAction, soundActions } from "#state/effects/soundActions.ts";
import {
  type StorageAction,
  storageActions,
} from "#state/effects/storageActions.ts";
import {
  type CollectionAction,
  collectionActions,
} from "#state/page/collectionActions.ts";
import {
  type ExerciseAction,
  exerciseActions,
} from "#state/page/exerciseActions.ts";
import {
  type ExerciseSamplesAction,
  exerciseSamplesActions,
} from "#state/page/exerciseSamplesActions.ts";
import {
  type HarmonicAnalysisAction,
  harmonicAnalysisActions,
} from "#state/page/harmonicAnalysis/harmonicAnalysisActions.ts";
import { type HeaderAction, headerActions } from "#state/page/headerActions.ts";
import { type HomeAction, homeActions } from "#state/page/homeActions.ts";
import {
  type LibraryAction,
  libraryActions,
} from "#state/page/libraryActions.ts";
import {
  type LibraryDetailsAction,
  libraryDetailsActions,
} from "#state/page/libraryDetailsActions.ts";
import {
  type LibraryFiltersAction,
  libraryFiltersActions,
} from "#state/page/libraryFiltersActions.ts";
import {
  type OwnPiecesAction,
  ownPiecesActions,
} from "#state/page/ownPiecesActions.ts";
import { type PieceAction, pieceActions } from "#state/page/pieceActions.ts";
import { type ScalesAction, scalesActions } from "#state/page/scalesActions.ts";
import {
  type ScalesExerciseAction,
  scalesExerciseActions,
} from "#state/page/scalesExerciseActions.ts";
import {
  type ScalesSamplesAction,
  scalesSamplesActions,
} from "#state/page/scalesSamplesActions.ts";
import {
  type SettingsAction,
  settingsActions,
} from "#state/page/settingsActions.ts";
import {
  type SettingsAssistantAction,
  settingsAssistantActions,
} from "#state/page/settingsAssistantActions.ts";
import {
  type SightReadingAction,
  sightReadingActions,
} from "#state/page/sightReadingActions.ts";
import {
  type InstrumentBadgeAction,
  instrumentBadgeActions,
} from "#state/ui/instrumentBadgeActions.ts";

const featureActionCreators = [
  appActions,
  analysisPassageActions,
  assistantActions,
  builtInActions,
  fileActions,
  midiActions,
  scoreActions,
  soundActions,
  storageActions,
  collectionActions,
  exerciseActions,
  exerciseSamplesActions,
  harmonicAnalysisActions,
  headerActions,
  homeActions,
  instrumentBadgeActions,
  libraryActions,
  libraryDetailsActions,
  libraryFiltersActions,
  ownPiecesActions,
  pieceActions,
  scalesActions,
  scalesExerciseActions,
  scalesSamplesActions,
  settingsActions,
  settingsAssistantActions,
  sightReadingActions,
] as const;

/** Every feature's action creators, in one object. */
export const actions = Object.assign({}, ...featureActionCreators) as Merged<
  typeof featureActionCreators
>;

export type AppAction =
  | AppOwnAction
  | AnalysisPassageAction
  | AssistantAction
  | BuiltInAction
  | FileAction
  | MidiAction
  | ScoreAction
  | SoundAction
  | StorageAction
  | CollectionAction
  | ExerciseAction
  | ExerciseSamplesAction
  | HarmonicAnalysisAction
  | HeaderAction
  | HomeAction
  | InstrumentBadgeAction
  | LibraryAction
  | LibraryDetailsAction
  | LibraryFiltersAction
  | OwnPiecesAction
  | PieceAction
  | ScalesAction
  | ScalesExerciseAction
  | ScalesSamplesAction
  | SettingsAction
  | SettingsAssistantAction
  | SightReadingAction;

const appActionTypes: ReadonlySet<string> = new Set(Object.values(ActionType));

/** Tells whether a Redux action is one of the app's own, as opposed to one from Redux itself or a library. */
export function isAppAction(action: Action): action is AppAction {
  return appActionTypes.has(action.type);
}
