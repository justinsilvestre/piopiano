import type { Posix } from "#core/time.ts";
import { ActionType } from "#state/app/actionType.ts";
import type { Connection } from "#state/assistant/status.ts";
import type { PickedScore, ShippedGrades } from "#state/bridge/incoming.ts";
import type * as BuiltIn from "#state/library/builtIn.ts";
import type { Collection } from "#state/library/collection.ts";
import type { Declared } from "#state/library/declared.ts";
import type { Piece } from "#state/library/piece.ts";
import type { Section } from "#state/library/section.ts";
import type * as Midi from "#state/midi.ts";
import type { Attempt } from "#state/progress/attempt.ts";
import type * as ScaleAttempt from "#state/scales/attempt.ts";
import type { Scales } from "#state/scales.ts";
import type { Measure } from "#state/score/measure.ts";
import type { Step } from "#state/score/step.ts";
import type { Settings } from "#state/settings.ts";
import type { Exercise } from "#state/sightReading/exercise.ts";
import type { ExerciseAttempt } from "#state/sightReading/exerciseAttempt.ts";
import type * as ExerciseIndex from "#state/sightReading/exerciseIndex.ts";
import type { PieceIndex } from "#state/sightReading/pieceIndex.ts";
import type { SightReading } from "#state/sightReading.ts";

/** Everything read from storage when the app starts. */
export type StorageContents = Readonly<{
  pieces: readonly Piece[];
  builtInChoices: readonly BuiltIn.Choice[];
  sections: readonly Section[];
  attempts: readonly Attempt[];
  exercises: readonly Exercise[];
  exerciseAttempts: readonly ExerciseAttempt[];
  scaleAttempts: readonly ScaleAttempt.Attempt[];
  analyses: readonly PieceIndex[];
  sightReading: SightReading | undefined;
  scales: Scales | undefined;
  settings: Settings | undefined;
  assistantPassword: string | undefined;
}>;

/** The actions for events received from the bridges. */
export const bridgeActions = {
  bridgeStorageLoaded: (contents: StorageContents) =>
    ({ type: ActionType.BRIDGE_STORAGE_LOADED, ...contents }) as const,
  bridgeStorageFailed: (reason: string) =>
    ({ type: ActionType.BRIDGE_STORAGE_FAILED, reason }) as const,
  bridgeBuiltInsListed: (
    entries: readonly BuiltIn.Entry[],
    collections: readonly Collection[],
    grades: ShippedGrades | undefined,
  ) =>
    ({
      type: ActionType.BRIDGE_BUILT_INS_LISTED,
      entries,
      collections,
      grades,
    }) as const,
  bridgeBuiltInIndexRead: (index: ExerciseIndex.Shipped) =>
    ({ type: ActionType.BRIDGE_BUILT_IN_INDEX_READ, index }) as const,
  bridgeBuiltInIndexFailed: () =>
    ({ type: ActionType.BRIDGE_BUILT_IN_INDEX_FAILED }) as const,
  bridgeBuiltInsListFailed: (reason: string) =>
    ({ type: ActionType.BRIDGE_BUILT_INS_LIST_FAILED, reason }) as const,
  bridgeBuiltInLoaded: (pieceId: string, musicXml: string) =>
    ({ type: ActionType.BRIDGE_BUILT_IN_LOADED, pieceId, musicXml }) as const,
  bridgeBuiltInLoadFailed: (pieceId: string, reason: string) =>
    ({
      type: ActionType.BRIDGE_BUILT_IN_LOAD_FAILED,
      pieceId,
      reason,
    }) as const,
  bridgeMidiChanged: (state: Midi.State) =>
    ({ type: ActionType.BRIDGE_MIDI_CHANGED, state }) as const,
  bridgeMidiNoteOn: (midi: number, at: Posix) =>
    ({ type: ActionType.BRIDGE_MIDI_NOTE_ON, midi, at }) as const,
  bridgeMidiNoteOff: (midi: number, at: Posix) =>
    ({ type: ActionType.BRIDGE_MIDI_NOTE_OFF, midi, at }) as const,
  bridgePlaybackStarted: (originMs: number) =>
    ({ type: ActionType.BRIDGE_PLAYBACK_STARTED, originMs }) as const,
  bridgePlaybackPosition: (index: number) =>
    ({ type: ActionType.BRIDGE_PLAYBACK_POSITION, index }) as const,
  bridgePlaybackEnded: () =>
    ({ type: ActionType.BRIDGE_PLAYBACK_ENDED }) as const,
  bridgeScoresPicked: (scores: readonly PickedScore[]) =>
    ({ type: ActionType.BRIDGE_SCORES_PICKED, scores }) as const,
  /** Takes the Elm constructor's record: `{ name, reason }`. */
  bridgeFileRejected: (rejection: Readonly<{ name: string; reason: string }>) =>
    ({ type: ActionType.BRIDGE_FILE_REJECTED, ...rejection }) as const,
  bridgeBundlePicked: (text: string) =>
    ({ type: ActionType.BRIDGE_BUNDLE_PICKED, text }) as const,
  bridgeDeclarationsRead: (pieceId: string, declared: Declared) =>
    ({ type: ActionType.BRIDGE_DECLARATIONS_READ, pieceId, declared }) as const,
  /** Takes the Elm constructor's record: `{ pieceId, steps, measures }`. */
  bridgeScoreExtracted: (
    extracted: Readonly<{
      pieceId: string;
      steps: readonly Step[];
      measures: readonly Measure[];
    }>,
  ) => ({ type: ActionType.BRIDGE_SCORE_EXTRACTED, ...extracted }) as const,
  bridgeScoreExtractFailed: (pieceId: string) =>
    ({ type: ActionType.BRIDGE_SCORE_EXTRACT_FAILED, pieceId }) as const,
  bridgeConnectionChecked: (connection: Connection) =>
    ({ type: ActionType.BRIDGE_CONNECTION_CHECKED, connection }) as const,
  bridgeAssistantReplied: (requestId: string, content: string) =>
    ({
      type: ActionType.BRIDGE_ASSISTANT_REPLIED,
      requestId,
      content,
    }) as const,
  bridgeAssistantFailed: (requestId: string) =>
    ({ type: ActionType.BRIDGE_ASSISTANT_FAILED, requestId }) as const,
  bridgeExcerptBuilt: (requestId: string, musicXml: string) =>
    ({ type: ActionType.BRIDGE_EXCERPT_BUILT, requestId, musicXml }) as const,
  bridgeExcerptFailed: (requestId: string) =>
    ({ type: ActionType.BRIDGE_EXCERPT_FAILED, requestId }) as const,
};

export type BridgeAction = ReturnType<
  (typeof bridgeActions)[keyof typeof bridgeActions]
>;

export const isBridgeAction = (action: {
  type: string;
}): action is BridgeAction => action.type.startsWith("bridge/");
