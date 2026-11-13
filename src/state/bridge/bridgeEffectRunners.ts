/** Performs the bridges' effects through the platform, reporting what comes back as `bridge…` actions. */
import type { Result } from "#core/result.ts";
import { type AppAction, actions } from "#state/app/appAction.ts";
import type { EffectRunners } from "#state/app/effectRunner.ts";
import type { BridgeEffect } from "#state/bridge/bridgeEffect.ts";
import * as OutsideData from "#state/bridge/outsideData.ts";

export const bridgeEffectRunners = {
  loadStorage: (_effect, { effects, dispatch }) => {
    effects.loadStorage().then((records) => {
      const decoded = OutsideData.decodeStoredRecords(records);
      dispatch(orUndecodable(decoded, actions.bridgeStorageLoaded));
    }, reportStorageFailure(dispatch));
  },
  putRecord: ({ store, record }, { effects, dispatch }) => {
    effects.putRecord(store, record).catch(reportStorageFailure(dispatch));
  },
  deleteRecords: ({ store, ids }, { effects, dispatch }) => {
    effects.deleteRecords(store, ids).catch(reportStorageFailure(dispatch));
  },
  clearStorage: (_effect, { effects, dispatch }) => {
    effects.clearStorage().catch(reportStorageFailure(dispatch));
  },
  replaceAll: ({ records }, { effects, dispatch }) => {
    effects.replaceAll(records).catch(reportStorageFailure(dispatch));
  },
  putAssistantPassword: ({ password }, { effects, dispatch }) => {
    effects
      .putAssistantPassword(password)
      .catch(reportStorageFailure(dispatch));
  },
  selectMidiInput: ({ id }, { effects }) => effects.selectMidiInput(id),
  playNotes: ({ output, notes }, { effects }) =>
    effects.playNotes(output, notes),
  playSequence: ({ output, steps }, { effects }) =>
    effects.playSequence(output, steps),
  stopSounds: (_effect, { effects }) => effects.stopSounds(),
  startPlayback: ({ playback }, { effects, dispatch }) =>
    effects.startPlayback(playback, {
      started: (origin) => dispatch(actions.bridgePlaybackStarted(origin)),
      reached: (index) => dispatch(actions.bridgePlaybackPosition(index)),
      ended: () => dispatch(actions.bridgePlaybackEnded()),
    }),
  setPlaybackClicks: ({ clicks }, { effects }) =>
    effects.setPlaybackClicks(clicks),
  startMetronome: ({ beat }, { effects }) => effects.startMetronome(beat),
  stopPlayback: (_effect, { effects }) => effects.stopPlayback(),
  pickScores: (_effect, { effects, dispatch }) => {
    void effects.pickScores().then(({ scores, rejections }) => {
      if (scores.length > 0) dispatch(actions.bridgeScoresPicked(scores));
      for (const rejection of rejections)
        dispatch(actions.bridgeFileRejected(rejection));
    });
  },
  pickBundle: (_effect, { effects, dispatch }) => {
    void effects.pickBundle().then((text) => {
      if (text !== undefined) dispatch(actions.bridgeBundlePicked(text));
    });
  },
  downloadFile: ({ name, text }, { effects }) =>
    effects.downloadFile(name, text),
  readDeclarations: ({ pieceId, musicXml }, { effects, dispatch }) => {
    void effects
      .readDeclarations(musicXml)
      .then((declared) =>
        dispatch(actions.bridgeDeclarationsRead(pieceId, declared)),
      );
  },
  extractScore: ({ pieceId, score }, { effects, dispatch }) => {
    effects.extractScore(score).then(
      (extracted) =>
        dispatch(actions.bridgeScoreExtracted({ pieceId, ...extracted })),
      () => dispatch(actions.bridgeScoreExtractFailed(pieceId)),
    );
  },
  buildExcerpt: ({ requestId, score, excerpt }, { effects, dispatch }) => {
    effects.buildExcerpt(score, excerpt).then(
      (musicXml) => dispatch(actions.bridgeExcerptBuilt(requestId, musicXml)),
      () => dispatch(actions.bridgeExcerptFailed(requestId)),
    );
  },
  listBuiltIns: (_effect, { effects, dispatch }) => {
    effects.listBuiltIns().then(
      (listing) => {
        const decoded = OutsideData.decodeBuiltInListing(listing);
        dispatch(
          orUndecodable(decoded, ({ entries, collections, grades }) =>
            actions.bridgeBuiltInsListed(entries, collections, grades),
          ),
        );
      },
      (error) =>
        dispatch(actions.bridgeBuiltInsListFailed(describeError(error))),
    );
  },
  readBuiltInIndex: (_effect, { effects, dispatch }) => {
    effects.readBuiltInIndex().then(
      (index) => {
        const decoded = OutsideData.decodeBuiltInIndex(index);
        dispatch(orUndecodable(decoded, actions.bridgeBuiltInIndexRead));
      },
      () => dispatch(actions.bridgeBuiltInIndexFailed()),
    );
  },
  loadBuiltIn: ({ pieceId, file }, { effects, dispatch }) => {
    effects.loadBuiltIn(file).then(
      (musicXml) => dispatch(actions.bridgeBuiltInLoaded(pieceId, musicXml)),
      (error) =>
        dispatch(
          actions.bridgeBuiltInLoadFailed(pieceId, describeError(error)),
        ),
    );
  },
  listAssistantModels: ({ server }, { effects, dispatch }) => {
    void effects
      .listAssistantModels(server)
      .then((connection) =>
        dispatch(actions.bridgeConnectionChecked(connection)),
      );
  },
  askAssistant: ({ requestId, chat }, { effects, dispatch }) => {
    effects.askAssistant(chat).then(
      (content) => dispatch(actions.bridgeAssistantReplied(requestId, content)),
      () => dispatch(actions.bridgeAssistantFailed(requestId)),
    );
  },
} satisfies EffectRunners<BridgeEffect>;

function reportStorageFailure(dispatch: (action: AppAction) => void) {
  return (error: unknown) =>
    dispatch(actions.bridgeStorageFailed(describeError(error)));
}

/** The action for data that was read, or the action that reports why it could not be read. */
function orUndecodable<T>(
  decoded: Result<string, T>,
  toAction: (value: T) => AppAction,
): AppAction {
  return decoded.ok
    ? toAction(decoded.value)
    : actions.appOutsideDataUndecodable(decoded.error);
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
