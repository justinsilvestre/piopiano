/**
 * The application's update: routing, persistence of every change, and the wiring between outside events and the pages.
 * Each page's own actions go to that page's update; the changes a page asks for, as its requests,
 * are made here, since they change data the pages share.
 */

import { insert, remove } from "#core/dict.ts";
import * as Random from "#core/random.ts";
import { parseJson } from "#core/schema.ts";
import { ActionType } from "#state/app/actionType.ts";
import { type AppAction, actions } from "#state/app/appAction.ts";
import {
  type AppState,
  emptyData,
  isReady,
  type Notice,
  queryOf,
} from "#state/app/appState.ts";
import {
  delay,
  type Effect,
  focus,
  pushUrl,
  replaceUrl,
} from "#state/app/effect.ts";
import type { PageUpdate } from "#state/app/pageUpdate.ts";
import { type Update, updated } from "#state/app/updated.ts";
import * as Fill from "#state/assistant/fill.ts";
import * as Prompt from "#state/assistant/prompt.ts";
import * as Reply from "#state/assistant/reply.ts";
import type { Purpose, Status } from "#state/assistant/status.ts";
import * as Bundle from "#state/bundle.ts";
import type { AssistantAction } from "#state/effects/assistantActions.ts";
import * as AssistantEffect from "#state/effects/assistantEffects.ts";
import type { BuiltInAction } from "#state/effects/builtInActions.ts";
import type { ShippedGrades } from "#state/effects/builtInEffects.ts";
import * as BuiltInEffect from "#state/effects/builtInEffects.ts";
import type { FileAction } from "#state/effects/fileActions.ts";
import type { PickedScore } from "#state/effects/fileEffects.ts";
import * as FileEffect from "#state/effects/fileEffects.ts";
import type { MidiAction } from "#state/effects/midiActions.ts";
import * as MidiEffect from "#state/effects/midiEffects.ts";
import type { ScoreAction } from "#state/effects/scoreActions.ts";
import * as ScoreEffect from "#state/effects/scoreEffects.ts";
import type { SoundAction } from "#state/effects/soundActions.ts";
import * as SoundEffect from "#state/effects/soundEffects.ts";
import type { StorageAction } from "#state/effects/storageActions.ts";
import * as StorageEffect from "#state/effects/storageEffects.ts";
import * as Id from "#state/id.ts";
import * as BuiltIn from "#state/library/builtIn.ts";
import type { Declared } from "#state/library/declared.ts";
import * as Facets from "#state/library/facets.ts";
import * as FileDetails from "#state/library/fileDetails.ts";
import * as Piece from "#state/library/piece.ts";
import * as Section from "#state/library/section.ts";
import * as Midi from "#state/midi.ts";
import * as Collection from "#state/page/collection.ts";
import { isCollectionAction } from "#state/page/collectionActions.ts";
import * as Exercise from "#state/page/exercise.ts";
import { isExerciseAction } from "#state/page/exerciseActions.ts";
import * as ExerciseSamples from "#state/page/exerciseSamples.ts";
import { isExerciseSamplesAction } from "#state/page/exerciseSamplesActions.ts";
import * as HarmonicAnalysis from "#state/page/harmonicAnalysis/harmonicAnalysis.ts";
import { isHarmonicAnalysisAction } from "#state/page/harmonicAnalysis/harmonicAnalysisActions.ts";
import * as Home from "#state/page/home.ts";
import { isHomeAction } from "#state/page/homeActions.ts";
import * as Library from "#state/page/library.ts";
import { isLibraryAction } from "#state/page/libraryActions.ts";
import { isLibraryDetailsAction } from "#state/page/libraryDetailsActions.ts";
import { isLibraryFiltersAction } from "#state/page/libraryFiltersActions.ts";
import type * as OwnPieces from "#state/page/ownPieces.ts";
import { isOwnPiecesAction } from "#state/page/ownPiecesActions.ts";
import * as PiecePage from "#state/page/piece.ts";
import { isPieceAction } from "#state/page/pieceActions.ts";
import * as Scales from "#state/page/scales.ts";
import { isScalesAction } from "#state/page/scalesActions.ts";
import * as ScalesExercise from "#state/page/scalesExercise.ts";
import { isScalesExerciseAction } from "#state/page/scalesExerciseActions.ts";
import * as ScalesSamples from "#state/page/scalesSamples.ts";
import { isScalesSamplesAction } from "#state/page/scalesSamplesActions.ts";
import * as SettingsPage from "#state/page/settings.ts";
import { isSettingsAction } from "#state/page/settingsActions.ts";
import { isSettingsAssistantAction } from "#state/page/settingsAssistantActions.ts";
import * as SightReadingPage from "#state/page/sightReading.ts";
import { isSightReadingAction } from "#state/page/sightReadingActions.ts";
import type { Timing } from "#state/practice/engine.ts";
import * as Attempt from "#state/progress/attempt.ts";
import type { LibraryQuery } from "#state/route.ts";
import * as Route from "#state/route.ts";
import * as ScaleAttempt from "#state/scales/attempt.ts";
import * as Notation from "#state/scales/notation.ts";
import type { Request as ScalesRequest } from "#state/scales/request.ts";
import * as Requirements from "#state/scales/requirements.ts";
import * as ScoreRun from "#state/scales/scoreRun.ts";
import * as ScalesData from "#state/scales.ts";
import type { Measure } from "#state/score/measure.ts";
import type { Step } from "#state/score/step.ts";
import * as Session from "#state/session.ts";
import * as Assistant from "#state/settings/assistant.ts";
import * as Settings from "#state/settings.ts";
import * as ExerciseData from "#state/sightReading/exercise.ts";
import * as ExerciseAttempt from "#state/sightReading/exerciseAttempt.ts";
import * as Indexing from "#state/sightReading/indexing.ts";
import * as PieceIndex from "#state/sightReading/pieceIndex.ts";
import * as Request from "#state/sightReading/request.ts";
import * as SightReading from "#state/sightReading.ts";
import * as Format from "#state/ui/format.ts";
import * as InstrumentBadge from "#state/ui/instrumentBadge.ts";

type Next = Update<AppState>;

const untimed: Timing = { kind: "Untimed" };

export function update(model: AppState, action: AppAction): Next {
  const [next, effects] = updateWithoutExpiry(action, model);
  return updated(next, ...effects, ...expireNewInfo(model.notice, next.notice));
}

function updateWithoutExpiry(action: AppAction, model: AppState): Next {
  switch (action.type) {
    case ActionType.APP_LINK_CLICKED:
      return updated(model, pushUrl(action.url));

    case ActionType.APP_URL_CHANGED: {
      const url = new URL(action.url);
      const route = Route.fromUrl(url);
      const [harmonicAnalysis, leaving] = analysisLeft(route, model);
      const [entered, effects] = enterRoute(route, {
        ...model,
        piece: undefined,
        exercise: undefined,
        scalesExercise: undefined,
        harmonicAnalysis,
        notice: noticeAfterRouteChange(model.route, route, model.notice),
      });
      return updated(
        entered,
        ...leaving,
        ...effects,
        ...sectionFocus(url.hash),
      );
    }

    case ActionType.APP_OUTSIDE_DATA_UNDECODABLE:
      return updated({
        ...model,
        notice: problem(`Unexpected message from the bridge: ${action.error}`),
      });

    case ActionType.APP_TICK:
      return andThen(
        (ticked) => withScalesExerciseCmd(ScalesExercise.onTick, ticked),
        withExerciseCmd(
          Exercise.onTick,
          updateSession((session) => ({ ...session, now: action.now }), model),
        ),
      );

    case ActionType.APP_ZONE_RECEIVED:
      return updated(
        updateSession((session) => ({ ...session, zone: action.zone }), model),
      );

    case ActionType.APP_NOTICE_DISMISSED:
      return updated({ ...model, notice: undefined });

    case ActionType.APP_NOTICE_EXPIRED:
      return updated({
        ...model,
        notice: model.notice && keepUnlessText(action.text, model.notice),
      });

    case ActionType.APP_BADGE_DISMISSED:
      return updated({ ...model, instrumentBadge: InstrumentBadge.closed });

    case ActionType.APP_ANALYSIS_CONTINUED:
      return continueAnalysis(model);

    case ActionType.HEADER_SEARCH_TYPED:
      return searchTyped(action.search, model);

    case ActionType.INSTRUMENT_BADGE_TOGGLED:
      return updated({
        ...model,
        instrumentBadge: InstrumentBadge.toggle(model.instrumentBadge),
      });

    case ActionType.INSTRUMENT_BADGE_FOCUS_LEFT:
      return updated({ ...model, instrumentBadge: InstrumentBadge.closed });

    case ActionType.INSTRUMENT_BADGE_CHOSEN:
      return chooseInput(action.device, {
        ...model,
        instrumentBadge: InstrumentBadge.closed,
      });

    // OUTSIDE EVENTS

    case ActionType.STORAGE_LOADED:
    case ActionType.STORAGE_FAILED:
    case ActionType.BUILT_INS_LISTED:
    case ActionType.BUILT_IN_INDEX_READ:
    case ActionType.BUILT_IN_INDEX_FAILED:
    case ActionType.BUILT_INS_LIST_FAILED:
    case ActionType.BUILT_IN_LOADED:
    case ActionType.BUILT_IN_LOAD_FAILED:
    case ActionType.MIDI_CHANGED:
    case ActionType.MIDI_NOTE_ON:
    case ActionType.MIDI_NOTE_OFF:
    case ActionType.PLAYBACK_STARTED:
    case ActionType.PLAYBACK_STEP_REACHED:
    case ActionType.PLAYBACK_ENDED:
    case ActionType.SCORES_PICKED:
    case ActionType.FILE_REJECTED:
    case ActionType.BUNDLE_PICKED:
    case ActionType.DECLARATIONS_READ:
    case ActionType.SCORE_EXTRACTED:
    case ActionType.SCORE_EXTRACT_FAILED:
    case ActionType.ASSISTANT_CONNECTION_CHECKED:
    case ActionType.ASSISTANT_REPLIED:
    case ActionType.ASSISTANT_FAILED:
    case ActionType.EXCERPT_BUILT:
    case ActionType.EXCERPT_FAILED:
      return handleEvent(action, model);

    default:
      return updatePage(action, model);
  }
}

/** Hands a page's own actions to that page's update. */
function updatePage(action: AppAction, model: AppState): Next {
  const { session } = model;
  if (isHomeAction(action) || isAtPlace(action, "home")) {
    const [home, effects, requests] = Home.update(
      session.data.settings,
      action,
      model.home,
    );
    return applyRequests(
      applyHomeRequest,
      requests,
      updated({ ...model, home }, ...effects),
    );
  }
  if (
    isLibraryAction(action) ||
    isAtPlace(action, "library") ||
    (isLibraryFiltersAction(action) && action.place === "library")
  ) {
    const [library, effects, requests] = Library.update(
      model.libraryQuery,
      action,
      model.library,
    );
    return applyRequests(
      applyLibraryRequest,
      requests,
      updated({ ...model, library }, ...effects),
    );
  }
  if (
    isCollectionAction(action) ||
    (isLibraryFiltersAction(action) && action.place === "collection")
  ) {
    if (model.route.kind !== "CollectionRoute") return updated(model);
    const [collection, effects, requests] = Collection.update(
      model.route.query,
      action,
      model.collection,
    );
    return applyRequests(
      applyCollectionRequest,
      requests,
      updated({ ...model, collection }, ...effects),
    );
  }
  if (isSettingsAction(action) || isSettingsAssistantAction(action)) {
    const [settings, effects, requests] = SettingsPage.update(
      session.data.settings,
      action,
      model.settings,
    );
    return applyRequests(
      applySettingsRequest,
      requests,
      updated({ ...model, settings }, ...effects),
    );
  }
  if (isPieceAction(action))
    return withPiece(
      (pieceModel) => PiecePage.update(session, action, pieceModel),
      model,
    );
  if (isSightReadingAction(action)) {
    const [sightReading, effects, requests] = SightReadingPage.update(
      session,
      action,
      model.sightReading,
    );
    return applyRequests(
      applySightReadingRequest,
      requests,
      updated({ ...model, sightReading }, ...effects),
    );
  }
  if (isExerciseAction(action))
    return withExercise(
      (exercise) => Exercise.update(session, action, exercise),
      model,
    );
  if (isExerciseSamplesAction(action)) {
    const [exerciseSamples, effects] = ExerciseSamples.update(
      session,
      action,
      model.exerciseSamples,
    );
    return updated({ ...model, exerciseSamples }, ...effects);
  }
  if (isScalesAction(action)) {
    const [scales, effects, requests] = Scales.update(
      session,
      action,
      model.scales,
    );
    return applyRequests(
      applyScalesRequest,
      requests,
      updated({ ...model, scales }, ...effects),
    );
  }
  if (isHarmonicAnalysisAction(action)) {
    const [harmonicAnalysis, effects] = HarmonicAnalysis.update(
      session.data.settings.soundOutput,
      action,
      model.harmonicAnalysis,
    );
    return updated({ ...model, harmonicAnalysis }, ...effects);
  }
  if (isScalesSamplesAction(action)) {
    const [scalesSamples, effects] = ScalesSamples.update(
      action,
      model.scalesSamples,
    );
    return updated({ ...model, scalesSamples }, ...effects);
  }
  if (isScalesExerciseAction(action))
    return withScalesExercise(
      (exercise) => ScalesExercise.update(session, action, exercise),
      model,
    );
  return updated(model);
}

/**
 * Applies the changes to shared data that a page asked for, one after another, after the page's own update,
 * as part of the same update.
 */
function applyRequests<R>(
  apply: (request: R, model: AppState) => Next,
  requests: readonly R[],
  pageUpdated: Next,
): Next {
  return requests.reduce(
    (next, request) => andThen((current) => apply(request, current), next),
    pageUpdated,
  );
}

function applyHomeRequest(request: Home.AppRequest, model: AppState): Next {
  switch (request.kind) {
    case "SaveSettings":
      return saveSettings(request.settings, model);
    default:
      return applyOwnPiecesRequest(request, model);
  }
}

function applyOwnPiecesRequest(
  request: OwnPieces.AppRequest,
  model: AppState,
): Next {
  switch (request.kind) {
    case "EditDetails": {
      const piece = findPiece(request.id, model);
      return piece === undefined
        ? updated(model)
        : savePiece(
            Piece.setDetails(request.details, piece),
            setAssistantStatus(request.id, undefined, model),
          );
    }
    case "AskAssistant":
      return askAbout(request.purpose, request.id, model);
    case "DismissProposals":
      return Session.assistantStatus(request.id, model.session)?.kind ===
        "Proposed"
        ? updated(setAssistantStatus(request.id, undefined, model))
        : updated(model);
    case "DeletePiece":
      return deletePiece(request.id, model);
  }
}

function applyLibraryRequest(
  request: Library.AppRequest,
  model: AppState,
): Next {
  switch (request.kind) {
    case "Navigate":
      return updated(model, navigateLibrary(request.history, request.query));
    default:
      return applyOwnPiecesRequest(request, model);
  }
}

function applyCollectionRequest(
  request: Collection.AppRequest,
  model: AppState,
): Next {
  return model.route.kind === "CollectionRoute"
    ? updated(
        model,
        pushUrl(
          Route.toPath({
            kind: "CollectionRoute",
            id: model.route.id,
            query: request.query,
          }),
        ),
      )
    : updated(model);
}

function applySettingsRequest(
  request: SettingsPage.AppRequest,
  model: AppState,
): Next {
  switch (request.kind) {
    case "SaveSettings":
      return saveSettings(request.settings, model);

    case "ChooseInput":
      return chooseInput(request.device, model);

    case "ExportData":
      return updated(
        model,
        FileEffect.downloadFile(
          `piopiano-${Format.date(model.session.zone, model.session.now)}.json`,
          JSON.stringify(
            Bundle.encode({
              exportedAt: model.session.now,
              data: model.session.data,
            }),
            null,
            2,
          ),
        ),
      );

    case "ClearData":
      return updated(
        updateSession(
          (session) =>
            Session.setDeviceAnalyses(new Map(), {
              ...session,
              assistantPassword: undefined,
              assistant: new Map(),
            }),
          updateData(() => emptyData, {
            ...model,
            piece: undefined,
            notice: info("All data deleted."),
          }),
        ),
        StorageEffect.clearStorage(),
      );

    case "SaveAssistantPassword": {
      const { password } = request;
      return updated(
        updateSession(
          (session) => ({ ...session, assistantPassword: password }),
          model,
        ),
        StorageEffect.putAssistantPassword(password),
      );
    }

    case "CheckAssistantConnection": {
      const assistant = model.session.data.settings.assistant;
      return assistant.enabled
        ? updated(
            model,
            AssistantEffect.listAssistantModels(
              assistant,
              model.session.assistantPassword ?? "",
            ),
          )
        : updated(model);
    }
  }
}

function applySightReadingRequest(
  request: SightReadingPage.AppRequest,
  model: AppState,
): Next {
  switch (request.kind) {
    case "BeginExercises":
      return updated(
        { ...model, exerciseRequest: request.request },
        pushUrl("/sight-reading/exercise"),
      );

    case "SaveSightReading":
      return saveSightReading(request.sightReading, model);
  }
}

function saveSightReading(
  sightReading: SightReading.SightReading,
  model: AppState,
): Next {
  return updated(
    updateData((data) => ({ ...data, sightReading }), model),
    StorageEffect.putRecord(
      "SightReadingStore",
      SightReading.encode(sightReading),
    ),
  );
}

function applyPieceRequest(
  request: PiecePage.AppRequest,
  model: AppState,
): Next {
  switch (request.kind) {
    case "SaveSettings":
      return saveSettings(request.settings, model);

    case "RecordAttempt": {
      const [id, seeded] = freshId(model);
      const attempt = { id, ...request.attempt };
      return updated(
        updateData(
          (data) => ({ ...data, attempts: [attempt, ...data.attempts] }),
          seeded,
        ),
        StorageEffect.putRecord("Attempts", Attempt.encode(attempt)),
      );
    }

    case "CreateSection": {
      const [id, [created, effects]] = createSection(request.section, model);
      return updated(
        mapPiece(
          (pieceModel) => ({ ...pieceModel, selectedSectionId: id }),
          created,
        ),
        ...effects,
      );
    }

    case "CreateSections":
      return request.sections.reduce<Next>(
        (step, section) =>
          andThen((current) => createSection(section, current)[1], step),
        updated(model),
      );

    case "UpdateSection": {
      const { section } = request;
      return updated(
        updateData(
          (data) => ({
            ...data,
            sections: data.sections.map((current) =>
              replaceIf(section, current),
            ),
          }),
          model,
        ),
        StorageEffect.putRecord("Sections", Section.encode(section)),
      );
    }

    case "UpdatePiece":
      return savePiece(request.piece, model);

    case "DeleteSection": {
      const { sectionId } = request;
      const attemptIds = model.session.data.attempts
        .filter((attempt) => attempt.sectionId === sectionId)
        .map((attempt) => attempt.id);
      return updated(
        updateData(
          (data) => ({
            ...data,
            sections: data.sections.filter(
              (section) => section.id !== sectionId,
            ),
            attempts: data.attempts.filter(
              (attempt) => attempt.sectionId !== sectionId,
            ),
          }),
          model,
        ),
        StorageEffect.deleteRecords("Sections", [sectionId]),
        StorageEffect.deleteRecords("Attempts", attemptIds),
      );
    }

    case "KeyPressed":
      return keyPressed(untimed, request.midi, model);

    case "KeyReleased":
      return keyReleased(untimed, request.midi, model);

    case "ModeRemembered":
      return updated({ ...model, pieceMode: request.mode });

    case "WholeRunFinished":
      return recordScoreRun(request.attempt, model);
  }
}

function applyExerciseRequest(
  request: Exercise.AppRequest,
  model: AppState,
): Next {
  switch (request.kind) {
    case "RecordExercise": {
      const { exercise } = request;
      return updated(
        updateData(
          (data) => ({ ...data, exercises: [exercise, ...data.exercises] }),
          model,
        ),
        StorageEffect.putRecord("Exercises", ExerciseData.encode(exercise)),
      );
    }

    case "RecordExerciseAttempt": {
      const [id, seeded] = freshId(model);
      const attempt = { id, ...request.attempt };
      return updated(
        updateData(
          (data) => ({
            ...data,
            exerciseAttempts: [attempt, ...data.exerciseAttempts],
          }),
          seeded,
        ),
        StorageEffect.putRecord(
          "ExerciseAttempts",
          ExerciseAttempt.encode(attempt),
        ),
      );
    }

    case "SaveSightReading":
      return saveSightReading(request.sightReading, model);

    case "OpenPiece":
      return updated(
        { ...model, exerciseRequest: undefined },
        pushUrl(`/piece/${request.pieceId}`),
      );

    case "Finished":
      return updated(
        { ...model, exerciseRequest: undefined },
        pushUrl("/sight-reading"),
      );
  }
}

function applyScalesRequest(request: Scales.AppRequest, model: AppState): Next {
  return saveScales(request.scales, model);
}

function applyScalesExerciseRequest(
  request: ScalesExercise.AppRequest,
  model: AppState,
): Next {
  switch (request.kind) {
    case "SaveScales":
      return saveScales(request.scales, model);

    case "RecordScaleAttempt": {
      const [id, seeded] = freshId(model);
      return recordScaleAttempt({ id, ...request.attempt }, seeded);
    }

    case "OpenItem":
      return updated(
        model,
        pushUrl(
          Route.toPath({ kind: "ScaleItemRoute", value: request.itemId }),
        ),
      );

    case "Finished":
      return updated(model, pushUrl(Route.toPath({ kind: "ScalesRoute" })));
  }
}

/** Whether an action belongs to the own pieces, or to their details form, listed at a place. */
function isAtPlace(action: AppAction, place: "home" | "library"): boolean {
  return (
    (isOwnPiecesAction(action) || isLibraryDetailsAction(action)) &&
    action.place === place
  );
}

function enterRoute(route: Route.Route, model: AppState): Next {
  const ready = isReady(model);
  switch (route.kind) {
    case "PieceRoute": {
      if (!ready) break;
      const piece = Session.findPiece(route.value, model.session);
      if (piece === undefined)
        return updated({ ...model, route: { kind: "NotFoundRoute" } });
      if (piece.edition !== undefined)
        return updated(
          { ...model, route },
          SoundEffect.stopPlayback(),
          BuiltInEffect.loadBuiltIn(piece.edition, route.value),
        );
      return openPiece(piece, { ...model, route });
    }

    case "LibraryRoute":
      return updated(
        { ...model, route, libraryQuery: queryOf(route) },
        SoundEffect.stopPlayback(),
      );

    case "CollectionRoute":
      return updated(
        {
          ...model,
          route,
          collection:
            model.collection.id === route.id
              ? model.collection
              : Collection.init(route.id),
        },
        SoundEffect.stopPlayback(),
      );

    case "ExerciseRoute": {
      if (!ready) break;
      const request = model.exerciseRequest;
      if (request === undefined)
        return updated(
          { ...model, route: { kind: "SightReadingRoute" } },
          replaceUrl("/sight-reading"),
        );
      if (
        Session.isPreparingExercises(model.session) &&
        Request.choosesExercises(request)
      ) {
        const [read, effects] = readBuiltInIndex({
          ...model,
          route,
          exercise: undefined,
        });
        return updated(read, SoundEffect.stopPlayback(), ...effects);
      }
      return openExercise(request, { ...model, route });
    }

    case "SightReadingRoute": {
      if (!ready) break;
      const [read, effects] = readBuiltInIndex({ ...model, route });
      return updated(read, SoundEffect.stopPlayback(), ...effects);
    }

    case "ExerciseSamplesRoute":
      if (!ready) break;
      return model.isDev
        ? andThen(requestSampleExcerpts, readBuiltInIndex({ ...model, route }))
        : updated({ ...model, route: { kind: "NotFoundRoute" } });

    case "ScalesExerciseRoute":
      if (!ready) break;
      return openScalesExercise(route.value, { ...model, route });

    case "ScaleItemRoute": {
      if (!ready) break;
      const item = Requirements.find(route.value);
      return item === undefined
        ? updated({ ...model, route: { kind: "NotFoundRoute" } })
        : updated(
            {
              ...model,
              route,
              piece: PiecePage.withMode(
                model.pieceMode,
                PiecePage.initGenerated(
                  Notation.piece(scalesLevel(model), item),
                ),
              ),
            },
            SoundEffect.stopPlayback(),
          );
    }

    case "HarmonicAnalysisRoute":
      return analysisEntered(route, model);

    case "PieceAnalysisRoute": {
      if (!ready) break;
      const piece = Session.findPiece(route.value, model.session);
      if (piece === undefined)
        return updated({ ...model, route: { kind: "NotFoundRoute" } });
      const [harmonicAnalysis, effects] = HarmonicAnalysis.openPiece(
        piece,
        ScoreEffect.scoreOf(piece),
        model.harmonicAnalysis,
      );
      return updated(
        { ...model, route, harmonicAnalysis },
        SoundEffect.stopPlayback(),
        ...effects,
      );
    }

    case "ScalesSamplesRoute":
      return model.isDev
        ? updated({ ...model, route }, SoundEffect.stopPlayback())
        : updated({ ...model, route: { kind: "NotFoundRoute" } });

    default:
      break;
  }
  return updated({ ...model, route }, SoundEffect.stopPlayback());
}

/**
 * Opens the analysis screen: the prepared example, or, in development, a prepared passage of the benchmark's reference set.
 * Outside development a prepared passage is not found.
 */
function analysisEntered(
  route: Extract<Route.Route, { kind: "HarmonicAnalysisRoute" }>,
  model: AppState,
): Next {
  if (route.passage === undefined) {
    const isOnPassage = model.harmonicAnalysis.source === "Passage";
    const harmonicAnalysis = isOnPassage
      ? HarmonicAnalysis.init
      : model.harmonicAnalysis;
    return updated(
      { ...model, route, harmonicAnalysis },
      SoundEffect.stopPlayback(),
    );
  }
  if (!model.isDev)
    return updated({ ...model, route: { kind: "NotFoundRoute" } });
  const [harmonicAnalysis, effects] = HarmonicAnalysis.openPassage(
    route.passage,
    model.harmonicAnalysis,
  );
  return updated(
    { ...model, route, harmonicAnalysis },
    SoundEffect.stopPlayback(),
    ...effects,
  );
}

/** The analysis screen once its address gives way to another, which stops any work on a piece's analysis and lets go of it. */
function analysisLeft(
  route: Route.Route,
  model: AppState,
): Update<HarmonicAnalysis.Model> {
  return analysedOn(route) === analysedOn(model.route)
    ? updated(model.harmonicAnalysis)
    : HarmonicAnalysis.left(model.harmonicAnalysis);
}

/** What the analysis screen at the route analyses on the device, by the name its work goes by, if anything. */
function analysedOn(route: Route.Route): string | undefined {
  if (route.kind === "PieceAnalysisRoute") return `piece ${route.value}`;
  if (route.kind === "HarmonicAnalysisRoute" && route.passage !== undefined)
    return `passage ${route.passage.name}`;
  return undefined;
}

/**
 * Shows what was typed in the header's search in the Library.
 * Typed on the Library, it replaces the current history entry; typed elsewhere, it opens the Library with the last query and the new search.
 */
function searchTyped(search: string, model: AppState): Next {
  const withSearch = (query: LibraryQuery): LibraryQuery => ({
    ...query,
    selection: { ...query.selection, search },
  });
  if (model.route.kind === "LibraryRoute")
    return updated(
      model,
      navigateLibrary("Replace", withSearch(queryOf(model.route))),
    );
  return updated(
    { ...model, libraryQuery: withSearch(model.libraryQuery) },
    navigateLibrary("Push", withSearch(model.libraryQuery)),
  );
}

function navigateLibrary(
  history: Library.History,
  query: LibraryQuery,
): Effect {
  const path = Route.toPath({ kind: "LibraryRoute", ...query });
  switch (history) {
    case "Push":
      return pushUrl(path);
    case "Replace":
      return replaceUrl(path);
  }
}

/** The user's scales level, or Initial before they have chosen one. */
function scalesLevel(model: AppState): number {
  return model.session.data.scales?.level ?? 0;
}

function requestSampleExcerpts(model: AppState): Next {
  const [exerciseSamples, effects] = ExerciseSamples.requestExcerpts(
    model.session,
    model.exerciseSamples,
  );
  return updated({ ...model, exerciseSamples }, ...effects);
}

/** Opens the route, has the instrument listen, and starts analysing pieces once the app is ready. */
function startWhenReady(model: AppState): Next {
  if (!isReady(model)) return updated(model);
  const [entered, effects] = enterRoute(model.route, model);
  return updated(
    entered,
    ...effects,
    ...syncInput(entered),
    ...extractUnanalysed(entered),
  );
}

/** Shows a piece whose MusicXML is at hand, marking it as just opened. */
function openPiece(piece: Piece.Piece, model: AppState): Next {
  const touched = { ...piece, lastOpenedAt: model.session.now };
  return storePiece(touched, {
    ...model,
    piece: PiecePage.withMode(model.pieceMode, PiecePage.init(touched)),
  });
}

/** Shows a built-in piece once its MusicXML has been loaded, if the user is still waiting for it. */
function builtInLoaded(
  pieceId: string,
  musicXml: string,
  model: AppState,
): Next {
  const piece = Session.findPiece(pieceId, model.session);
  return isPieceRoute(pieceId, model.route) &&
    model.piece === undefined &&
    piece !== undefined
    ? openPiece({ ...piece, musicXml }, model)
    : updated(model);
}

function isPieceRoute(pieceId: string, route: Route.Route): boolean {
  return route.kind === "PieceRoute" && route.value === pieceId;
}

/** Starts the exercise screen for a request, with a seed of its own for choosing exercises and their ids. */
function openExercise(request: Request.Request, model: AppState): Next {
  const [exercise, effects, seed] = Exercise.init(
    model.session,
    model.seed,
    request,
  );
  return updated(
    { ...model, exercise, seed },
    SoundEffect.stopPlayback(),
    ...effects,
  );
}

/** Runs an exercise page update. */
function withExercise(
  step: (
    exercise: Exercise.Model,
  ) => PageUpdate<Exercise.Model, Exercise.AppRequest>,
  model: AppState,
): Next {
  if (model.exercise === undefined) return updated(model);
  const [exercise, effects, requests] = step(model.exercise);
  return applyRequests(
    applyExerciseRequest,
    requests,
    updated({ ...model, exercise }, ...effects),
  );
}

function withExerciseCmd(
  step: (
    session: Session.Session,
    exercise: Exercise.Model,
  ) => PageUpdate<Exercise.Model, Exercise.AppRequest>,
  model: AppState,
): Next {
  return withExercise((exercise) => step(model.session, exercise), model);
}

function mapExercise(
  change: (exercise: Exercise.Model) => Exercise.Model,
  model: AppState,
): AppState {
  return {
    ...model,
    exercise: model.exercise && change(model.exercise),
  };
}

/** Starts the scales exercise screen for a request, with the seed it needs for choosing a level check's items. */
function openScalesExercise(request: ScalesRequest, model: AppState): Next {
  const [scalesExercise, effects, seed] = ScalesExercise.init(
    model.session,
    model.seed,
    request,
  );
  return updated(
    { ...model, scalesExercise, seed },
    SoundEffect.stopPlayback(),
    ...effects,
  );
}

/** Runs a scales exercise page update. */
function withScalesExercise(
  step: (
    exercise: ScalesExercise.Model,
  ) => PageUpdate<ScalesExercise.Model, ScalesExercise.AppRequest>,
  model: AppState,
): Next {
  if (model.scalesExercise === undefined) return updated(model);
  const [scalesExercise, effects, requests] = step(model.scalesExercise);
  return applyRequests(
    applyScalesExerciseRequest,
    requests,
    updated({ ...model, scalesExercise }, ...effects),
  );
}

function withScalesExerciseCmd(
  step: (
    session: Session.Session,
    exercise: ScalesExercise.Model,
  ) => PageUpdate<ScalesExercise.Model, ScalesExercise.AppRequest>,
  model: AppState,
): Next {
  return withScalesExercise((exercise) => step(model.session, exercise), model);
}

function mapScalesExercise(
  change: (exercise: ScalesExercise.Model) => ScalesExercise.Model,
  model: AppState,
): AppState {
  return {
    ...model,
    scalesExercise: model.scalesExercise && change(model.scalesExercise),
  };
}

/** Runs a piece page update. */
function withPiece(
  step: (
    pieceModel: PiecePage.Model,
  ) => PageUpdate<PiecePage.Model, PiecePage.AppRequest>,
  model: AppState,
): Next {
  if (model.piece === undefined) return updated(model);
  const [piece, effects, requests] = step(model.piece);
  return applyRequests(
    applyPieceRequest,
    requests,
    updated({ ...model, piece }, ...effects),
  );
}

// EFFECTS

function savePiece(piece: Piece.Piece, model: AppState): Next {
  return storePiece(piece, model);
}

/** Keeps a change to a piece. For a built-in piece, only the user's choices are kept. */
function storePiece(piece: Piece.Piece, model: AppState): Next {
  const choice = BuiltIn.choiceOf(piece);
  if (choice !== undefined)
    return updated(
      updateData(
        (data) => ({
          ...data,
          builtInChoices: [
            choice,
            ...data.builtInChoices.filter((kept) => kept.id !== choice.id),
          ],
        }),
        model,
      ),
      StorageEffect.putRecord("BuiltInChoices", BuiltIn.encodeChoice(choice)),
    );
  return updated(
    replacePiece(piece, model),
    StorageEffect.putRecord("Pieces", Piece.encode(piece)),
  );
}

function deletePiece(id: string, model: AppState): Next {
  const data = model.session.data;
  const sectionIds = data.sections
    .filter((section) => section.pieceId === id)
    .map((section) => section.id);
  const attemptIds = data.attempts
    .filter((attempt) => attempt.pieceId === id)
    .map((attempt) => attempt.id);
  return updated(
    updateData(
      () => ({
        ...data,
        pieces: data.pieces.filter((piece) => piece.id !== id),
        sections: data.sections.filter((section) => section.pieceId !== id),
        attempts: data.attempts.filter((attempt) => attempt.pieceId !== id),
      }),
      updateSession(
        (session) => Session.removeDeviceAnalysis(id, session),
        setAssistantStatus(id, undefined, model),
      ),
    ),
    StorageEffect.deleteRecords("Pieces", [id]),
    StorageEffect.deleteRecords("Sections", sectionIds),
    StorageEffect.deleteRecords("Attempts", attemptIds),
    StorageEffect.deleteRecords("Analyses", [id]),
  );
}

/** Records a run through a scale's or arpeggio's whole score as having played it through from the score. */
function recordScoreRun(
  run: Omit<Attempt.Attempt, "id">,
  model: AppState,
): Next {
  if (model.route.kind !== "ScaleItemRoute") return updated(model);
  const [id, seeded] = freshId(model);
  const item = Requirements.find(model.route.value);
  const attempt =
    item && ScoreRun.toAttempt(scalesLevel(model), item, { id, ...run });
  return attempt === undefined
    ? updated(model)
    : recordScaleAttempt(attempt, seeded);
}

function recordScaleAttempt(
  attempt: ScaleAttempt.Attempt,
  model: AppState,
): Next {
  return updated(
    updateData(
      (data) => ({ ...data, scaleAttempts: [attempt, ...data.scaleAttempts] }),
      model,
    ),
    StorageEffect.putRecord("ScaleAttempts", ScaleAttempt.encode(attempt)),
  );
}

function saveScales(scales: ScalesData.Scales, model: AppState): Next {
  return updated(
    updateData((data) => ({ ...data, scales }), model),
    StorageEffect.putRecord("ScalesStore", ScalesData.encode(scales)),
  );
}

/** Stores a new section without changing which section is selected, and returns the section's id. */
function createSection(
  build: Omit<Section.Section, "id">,
  model: AppState,
): readonly [string, Next] {
  const [id, seeded] = freshId(model);
  const section = { id, ...build };
  return [
    id,
    updated(
      updateData(
        (data) => ({ ...data, sections: [section, ...data.sections] }),
        seeded,
      ),
      StorageEffect.putRecord("Sections", Section.encode(section)),
    ),
  ];
}

// OUTSIDE EVENTS

/** What the devices and services the app reaches report, from stored data to notes played on the instrument. */
type OutsideEvent =
  | AssistantAction
  | BuiltInAction
  | FileAction
  | MidiAction
  | ScoreAction
  | SoundAction
  | StorageAction;

function handleEvent(event: OutsideEvent, model: AppState): Next {
  switch (event.type) {
    case ActionType.STORAGE_LOADED: {
      const data: Bundle.Data = {
        pieces: event.pieces,
        builtInChoices: event.builtInChoices,
        sections: event.sections,
        attempts: event.attempts,
        exercises: event.exercises,
        exerciseAttempts: event.exerciseAttempts,
        scaleAttempts: event.scaleAttempts,
        sightReading: event.sightReading,
        scales: event.scales,
        settings: event.settings ?? Settings.default_,
      };
      return startWhenReady(
        updateSession(
          (session) =>
            Session.setDeviceAnalyses(byPieceId(event.analyses), {
              ...session,
              assistantPassword: event.assistantPassword,
            }),
          updateData(() => data, { ...model, loaded: true }),
        ),
      );
    }

    case ActionType.STORAGE_FAILED:
      return updated({
        ...model,
        notice: problem(`Storage problem: ${event.reason}`),
      });

    case ActionType.BUILT_INS_LISTED:
      return startWhenReady(
        updateSession(
          (session) => ({
            ...builtInsListed(event.entries, event.grades, session),
            collections: event.collections,
          }),
          { ...model, builtInsListed: true },
        ),
      );

    case ActionType.BUILT_IN_INDEX_READ:
      return event.index.analyserVersion === PieceIndex.version
        ? builtInIndexSettled({ kind: "Read", value: event.index.index }, model)
        : builtInIndexSettled({ kind: "Unreadable" }, model);

    case ActionType.BUILT_IN_INDEX_FAILED:
      return builtInIndexSettled({ kind: "Unreadable" }, model);

    case ActionType.BUILT_INS_LIST_FAILED:
      return startWhenReady({
        ...model,
        builtInsListed: true,
        notice: problem(
          `The built-in pieces could not be listed: ${event.reason}`,
        ),
      });

    case ActionType.BUILT_IN_LOADED:
      return builtInLoaded(event.pieceId, event.musicXml, model);

    case ActionType.BUILT_IN_LOAD_FAILED:
      return isPieceRoute(event.pieceId, model.route)
        ? updated({
            ...model,
            route: { kind: "NotFoundRoute" },
            notice: problem(
              `This built-in piece could not be loaded: ${event.reason}`,
            ),
          })
        : updated(model);

    case ActionType.MIDI_CHANGED:
      return midiChanged(event.state, model);

    case ActionType.MIDI_NOTE_ON:
      return keyPressed({ kind: "Timed", value: event.at }, event.midi, model);

    case ActionType.MIDI_NOTE_OFF:
      return keyReleased({ kind: "Timed", value: event.at }, event.midi, model);

    case ActionType.PLAYBACK_STARTED: {
      const { originMs } = event;
      return updated(
        mapScalesExercise(
          (exercise) => ScalesExercise.onPlaybackStarted(originMs, exercise),
          mapExercise(
            (exercise) => Exercise.onPlaybackStarted(originMs, exercise),
            mapPiece(
              (pieceModel) => PiecePage.onPlaybackStarted(originMs, pieceModel),
              model,
            ),
          ),
        ),
      );
    }

    case ActionType.PLAYBACK_STEP_REACHED: {
      const { index } = event;
      return updated(
        mapScalesExercise(
          (exercise) => ScalesExercise.onPlaybackPosition(index, exercise),
          mapExercise(
            (exercise) => Exercise.onPlaybackPosition(index, exercise),
            mapPiece(
              (pieceModel) => PiecePage.onPlaybackPosition(index, pieceModel),
              model,
            ),
          ),
        ),
      );
    }

    case ActionType.PLAYBACK_ENDED:
      return andThen(
        (ended) =>
          withScalesExercise(
            (exercise) =>
              ScalesExercise.onPlaybackEnded(ended.session, exercise),
            ended,
          ),
        andThen(
          (ended) =>
            withExercise(
              (exercise) => Exercise.onPlaybackEnded(ended.session, exercise),
              ended,
            ),
          withPiece(
            (pieceModel) =>
              PiecePage.onPlaybackEnded(model.session, pieceModel),
            model,
          ),
        ),
      );

    case ActionType.EXCERPT_BUILT: {
      const { requestId, musicXml } = event;
      return updated(
        mapExercise(
          (exercise) => Exercise.onExcerptBuilt(requestId, musicXml, exercise),
          {
            ...model,
            exerciseSamples: ExerciseSamples.onExcerptBuilt(
              requestId,
              musicXml,
              model.exerciseSamples,
            ),
          },
        ),
      );
    }

    case ActionType.EXCERPT_FAILED: {
      const { requestId } = event;
      return withExerciseCmd(
        (session, exercise) =>
          Exercise.onExcerptFailed(session, requestId, exercise),
        {
          ...model,
          exerciseSamples: ExerciseSamples.onExcerptFailed(
            requestId,
            model.exerciseSamples,
          ),
        },
      );
    }

    case ActionType.SCORES_PICKED:
      return addPieces(event.scores, model);

    case ActionType.FILE_REJECTED:
      return updated({
        ...model,
        notice: problem(`Could not add ${event.name}: ${event.reason}`),
      });

    case ActionType.BUNDLE_PICKED:
      return importBundle(event.text, model);

    case ActionType.SCORE_EXTRACTED:
      return scoreExtracted(event.pieceId, event.measures, event.steps, model);

    case ActionType.SCORE_EXTRACT_FAILED: {
      const { pieceId } = event;
      // A piece whose steps cannot be read counts as analysed, with no candidates, until the next launch.
      return updated(
        updateSession(
          (session) =>
            Session.putDeviceAnalysis(
              PieceIndex.withoutExcerpts(pieceId, PieceIndex.version),
              session,
            ),
          model,
        ),
      );
    }

    case ActionType.DECLARATIONS_READ:
      return declarationsRead(event.pieceId, event.declared, model);

    case ActionType.ASSISTANT_CONNECTION_CHECKED:
      return updated({
        ...model,
        settings: SettingsPage.connectionChecked(
          event.connection,
          model.settings,
        ),
      });

    case ActionType.ASSISTANT_REPLIED:
      return assistantReplied(event.requestId, event.content, model);

    case ActionType.ASSISTANT_FAILED:
      return assistantFailed(event.requestId, model);
  }
}

// INSTRUMENT

/** Makes an input the user's first preference and starts listening to it. */
function chooseInput(device: Midi.Device, model: AppState): Next {
  return saveSettings(
    Settings.preferInput(device.name, model.session.data.settings),
    model,
  );
}

function saveSettings(settings: Settings.Settings, model: AppState): Next {
  const saved = updateData((data) => ({ ...data, settings }), model);
  return updated(
    saved,
    StorageEffect.putRecord("SettingsStore", Settings.encode(settings)),
    ...syncInput(saved),
  );
}

/** Listens to the preferred MIDI input, if the app is not already listening to it. */
function syncInput(model: AppState): readonly Effect[] {
  const preferred = Midi.preferredInput(
    model.session.data.settings.preferredInputs,
    model.session.midi,
  )?.id;
  return preferred !== model.session.midi.activeInputId
    ? [MidiEffect.selectMidiInput(preferred)]
    : [];
}

/**
 * Records the new state of the MIDI devices, switches to a preferred input that has just been
 * connected, and has the instrument badge point out any input the user has never chosen.
 */
function midiChanged(midi: Midi.State, model: AppState): Next {
  const badge = model.midiReported
    ? InstrumentBadge.inputsChanged(
        model.session.data.settings.preferredInputs,
        model.session.midi,
        midi,
        model.instrumentBadge,
      )
    : model.instrumentBadge;
  const changed = updateSession((session) => ({ ...session, midi }), {
    ...model,
    midiReported: true,
    instrumentBadge: badge,
  });
  return updated(changed, ...syncInput(changed));
}

function keyPressed(timing: Timing, midi: number, model: AppState): Next {
  const pressed = updateSession(
    (session) => ({
      ...session,
      heldKeys: [midi, ...session.heldKeys.filter((held) => held !== midi)],
    }),
    model,
  );
  return andThen(
    (current) =>
      withScalesExerciseCmd(
        (session, exercise) =>
          ScalesExercise.onNoteOn(session, timing, midi, exercise),
        current,
      ),
    andThen(
      (current) =>
        withExerciseCmd(
          (session, exercise) =>
            Exercise.onNoteOn(session, timing, midi, exercise),
          current,
        ),
      withPiece(
        (pieceModel) =>
          PiecePage.onNoteOn(model.session, timing, midi, pieceModel),
        pressed,
      ),
    ),
  );
}

function keyReleased(timing: Timing, midi: number, model: AppState): Next {
  return withPiece(
    (pieceModel) => PiecePage.onNoteOff(timing, midi, pieceModel),
    updateSession(
      (session) => ({
        ...session,
        heldKeys: session.heldKeys.filter((held) => held !== midi),
      }),
      model,
    ),
  );
}

function addPieces(scores: readonly PickedScore[], model: AppState): Next {
  let current = model;
  let effects: readonly Effect[] = [];
  for (const score of scores) {
    const [id, seeded] = freshId(current);
    const fromFile = FileDetails.fromDeclared(score.declared);
    const piece: Piece.Piece = {
      id,
      title: nonEmpty(fromFile.title, score.name),
      composer: fromFile.composer,
      arranger: fromFile.arranger,
      genre: undefined,
      period: undefined,
      fileName: score.name,
      musicXml: score.musicXml,
      chosenKey: undefined,
      filledByAssistant: [],
      addedAt: current.session.now,
      lastOpenedAt: current.session.now,
      edition: undefined,
    };
    const [asked, askEffects] = current.session.data.settings.assistant
      .fillNewPieces
      ? askAssistant("FillIn", piece, score.declared, seeded)
      : updated(seeded);
    current = updateData(
      (data) => ({ ...data, pieces: [piece, ...data.pieces] }),
      asked,
    );
    effects = [
      StorageEffect.putRecord("Pieces", Piece.encode(piece)),
      ScoreEffect.extractScore(piece),
      ...askEffects,
      ...effects,
    ];
  }
  return updated(
    {
      ...current,
      notice: info(
        `Added ${Format.quantity(scores.length, "piece", "pieces")}.`,
      ),
    },
    navigateLibrary("Push", yoursRecentlyOpened),
    ...effects,
  );
}

/** The Library as it is shown after adding pieces, so that the new pieces come first. */
const yoursRecentlyOpened: LibraryQuery = {
  selection: { ...Facets.none, source: "Yours" },
  sort: "RecentlyOpened",
  view: "PiecesView",
};

function importBundle(text: string, model: AppState): Next {
  const decoded = parseJson(Bundle.schema, text);
  if (!decoded.ok)
    return updated({
      ...model,
      notice: problem(`That file is not a piopiano bundle: ${decoded.error}`),
    });
  const bundle = decoded.value;
  const merged = Bundle.merge(bundle.data, model.session.data);
  const imported = updateSession(
    (session) => Session.setDeviceAnalyses(new Map(), session),
    updateData(() => merged, {
      ...model,
      notice: info(
        `Imported ${Format.quantity(bundle.data.pieces.length, "piece", "pieces")} and ${Format.quantity(bundle.data.attempts.length, "attempt", "attempts")}.`,
      ),
    }),
  );
  return updated(
    imported,
    StorageEffect.replaceAll(merged),
    ...syncInput(imported),
    ...extractUnanalysed(imported),
  );
}

// ANALYSIS

function byPieceId(
  analyses: readonly PieceIndex.PieceIndex[],
): ReadonlyMap<string, PieceIndex.PieceIndex> {
  return new Map(analyses.map((analysis) => [analysis.pieceId, analysis]));
}

/**
 * Takes the manifest of the built-in pieces and their shipped grades.
 * Grades that are missing or were worked out by another version of the analyser are not used,
 * and neither is the exercise index shipped with them, so that the built-in pieces are analysed on the device.
 */
function builtInsListed(
  entries: readonly BuiltIn.Entry[],
  shipped: ShippedGrades | undefined,
  session: Session.Session,
): Session.Session {
  if (shipped !== undefined && shipped.analyserVersion === PieceIndex.version)
    return Session.setShippedGrades(shipped.grades, {
      ...session,
      builtIns: entries,
    });
  return {
    ...session,
    builtIns: entries,
    builtInIndex: { kind: "Unreadable" },
  };
}

/** Asks for the built-in pieces' exercise index, unless it has been asked for already. */
function readBuiltInIndex(model: AppState): Next {
  return model.session.builtInIndex.kind === "NotRead"
    ? updated(
        updateSession(
          (session) => ({ ...session, builtInIndex: { kind: "Reading" } }),
          model,
        ),
        BuiltInEffect.readBuiltInIndex(),
      )
    : updated(model);
}

/**
 * Keeps the built-in pieces' exercise index, or analyses the built-in pieces on the device when it could not be read,
 * and opens the exercise screen if it was waiting for the index.
 */
function builtInIndexSettled(
  builtInIndex: Session.BuiltInIndex,
  model: AppState,
): Next {
  const settled = updateSession(
    (session) => ({ ...session, builtInIndex }),
    model,
  );
  const [opened, openEffects] = openWaiting(settled);
  return builtInIndex.kind === "Unreadable"
    ? updated(opened, ...openEffects, ...extractUnanalysed(opened))
    : updated(opened, ...openEffects);
}

function openWaiting(settled: AppState): Next {
  const { route, exercise, exerciseRequest } = settled;
  if (
    route.kind === "ExerciseRoute" &&
    exercise === undefined &&
    exerciseRequest !== undefined
  )
    return openExercise(exerciseRequest, settled);
  if (route.kind === "ExerciseSamplesRoute")
    return requestSampleExcerpts(settled);
  return updated(settled);
}

/** Asks for the steps of every piece, own or built-in, that has no current analysis, one request each. */
function extractUnanalysed(model: AppState): readonly Effect[] {
  return Session.pieces(model.session)
    .filter((piece) => !Session.isAnalysed(model.session, piece.id))
    .map(ScoreEffect.extractScore);
}

/**
 * Queues the analysis of a piece whose steps have arrived, in place of any earlier analysis of it still under way.
 * Analyses are carried out a turn at a time, each turn in its own update, so that the page keeps responding while a long piece is analysed.
 */
function scoreExtracted(
  pieceId: string,
  measures: readonly Measure[],
  steps: readonly Step[],
  model: AppState,
): Next {
  if (Session.findPiece(pieceId, model.session) === undefined)
    return updated(model);
  const queued = {
    ...model,
    analysing: [
      ...model.analysing.filter(
        (analysing) => Indexing.pieceIdOf(analysing) !== pieceId,
      ),
      Indexing.begin(pieceId, measures, steps),
    ],
  };
  return model.analysing.length === 0
    ? updated(queued, nextAnalysisTurn())
    : updated(queued);
}

/** Waits for the browser to handle other events, then continues the analysis at the front of the queue. */
function nextAnalysisTurn(): Effect {
  return delay(0, actions.appAnalysisContinued());
}

function continueAnalysis(model: AppState): Next {
  const [first, ...rest] = model.analysing;
  if (first === undefined) return updated(model);
  const progress = Indexing.continue_(first);
  switch (progress.kind) {
    case "Unfinished":
      return updated(
        { ...model, analysing: [progress.value, ...rest] },
        nextAnalysisTurn(),
      );
    case "Finished": {
      const [stored, effects] = storeAnalysis(progress.value, {
        ...model,
        analysing: rest,
      });
      return rest.length === 0
        ? updated(stored, ...effects)
        : updated(stored, ...effects, nextAnalysisTurn());
    }
  }
}

/** Stores what exercise selection needs from a finished analysis, worked out once rather than each time exercises are chosen. */
function storeAnalysis(
  pieceIndex: PieceIndex.PieceIndex,
  model: AppState,
): Next {
  if (Session.findPiece(pieceIndex.pieceId, model.session) === undefined)
    return updated(model);
  return updated(
    updateSession(
      (session) => Session.putDeviceAnalysis(pieceIndex, session),
      model,
    ),
    StorageEffect.putRecord("Analyses", PieceIndex.encode(pieceIndex)),
  );
}

// ASSISTANT

/**
 * Asks the assistant about a piece in the library, starting with the text its file declares.
 * Nothing is sent while the assistant is off.
 */
function askAbout(purpose: Purpose, id: string, model: AppState): Next {
  const piece = findPiece(id, model);
  if (
    piece === undefined ||
    !Assistant.isReady(model.session.data.settings.assistant)
  )
    return updated(model);
  return updated(
    setAssistantStatus(id, { kind: "Reading", value: purpose }, model),
    FileEffect.readDeclarations(piece),
  );
}

function declarationsRead(
  id: string,
  declared: Declared,
  model: AppState,
): Next {
  const status = Session.assistantStatus(id, model.session);
  const piece = findPiece(id, model);
  return status?.kind === "Reading" && piece !== undefined
    ? askAssistant(status.value, piece, declared, model)
    : updated(model);
}

/** Sends the assistant the piece's file name and the text its file declares. Nothing is sent while the assistant is off. */
function askAssistant(
  purpose: Purpose,
  piece: Piece.Piece,
  declared: Declared,
  model: AppState,
): Next {
  const assistant = model.session.data.settings.assistant;
  if (!Assistant.isReady(assistant))
    return updated(setAssistantStatus(piece.id, undefined, model));
  return updated(
    setAssistantStatus(piece.id, { kind: "Asking", purpose, declared }, model),
    AssistantEffect.askAssistant(
      assistant,
      model.session.assistantPassword ?? "",
      piece.id,
      Prompt.forPiece(piece.fileName, declared),
    ),
  );
}

/** Fills in a new piece's details from the reply, or keeps the proposals for the user to choose from. */
function assistantReplied(id: string, content: string, model: AppState): Next {
  const status = Session.assistantStatus(id, model.session);
  const piece = findPiece(id, model);
  if (status?.kind !== "Asking" || piece === undefined) return updated(model);
  const { purpose, declared } = status;
  const fromFile = FileDetails.fromDeclared(declared);
  const reply = Reply.read(
    { title: piece.title, fileTitle: fromFile.title, rights: declared.rights },
    content,
  );
  if (!reply.ok)
    return updated(
      setAssistantStatus(id, { kind: "Failed", value: purpose }, model),
    );
  switch (purpose) {
    case "FillIn":
      return savePiece(
        Fill.fill(fromFile, reply.value, piece),
        setAssistantStatus(id, undefined, model),
      );
    case "Propose":
      return updated(
        setAssistantStatus(id, { kind: "Proposed", ...reply.value }, model),
      );
  }
}

function assistantFailed(id: string, model: AppState): Next {
  const status = Session.assistantStatus(id, model.session);
  return status?.kind === "Asking"
    ? updated(
        setAssistantStatus(
          id,
          { kind: "Failed", value: status.purpose },
          model,
        ),
      )
    : updated(model);
}

function setAssistantStatus(
  id: string,
  status: Status | undefined,
  model: AppState,
): AppState {
  return updateSession(
    (session) => ({
      ...session,
      assistant:
        status === undefined
          ? remove(id, session.assistant)
          : insert(id, status, session.assistant),
    }),
    model,
  );
}

// MODEL HELPERS

function findPiece(id: string, model: AppState): Piece.Piece | undefined {
  return model.session.data.pieces.find((piece) => piece.id === id);
}

/** Applies a second update after a first, keeping the effects of both. */
function andThen(
  next: (model: AppState) => Next,
  [model, effects]: Next,
): Next {
  const [nextModel, nextEffects] = next(model);
  return updated(nextModel, ...effects, ...nextEffects);
}

function freshId(model: AppState): readonly [string, AppState] {
  const [id, seed] = Random.step(Id.generator, model.seed);
  return [id, { ...model, seed }];
}

function updateSession(
  change: (session: Session.Session) => Session.Session,
  model: AppState,
): AppState {
  return { ...model, session: change(model.session) };
}

function updateData(
  change: (data: Bundle.Data) => Bundle.Data,
  model: AppState,
): AppState {
  return updateSession(
    (session) => ({ ...session, data: change(session.data) }),
    model,
  );
}

function mapPiece(
  change: (pieceModel: PiecePage.Model) => PiecePage.Model,
  model: AppState,
): AppState {
  return { ...model, piece: model.piece && change(model.piece) };
}

function replacePiece(piece: Piece.Piece, model: AppState): AppState {
  return updateData(
    (data) => ({
      ...data,
      pieces: data.pieces.map((current) => replaceIf(piece, current)),
    }),
    model,
  );
}

function replaceIf<A extends Readonly<{ id: string }>>(
  replacement: A,
  current: A,
): A {
  return current.id === replacement.id ? replacement : current;
}

function nonEmpty(preferred: string, fallback: string): string {
  return preferred.trim() === "" ? fallback : preferred.trim();
}

/** Notices raised on the Library, such as the result of adding pieces, belong to it and are cleared on leaving it. Changing the Library's query does not count as leaving it. */
function noticeAfterRouteChange(
  from: Route.Route,
  to: Route.Route,
  notice: Notice | undefined,
): Notice | undefined {
  return from.kind === "LibraryRoute" && to.kind !== "LibraryRoute"
    ? undefined
    : notice;
}

function info(text: string): Notice {
  return { text, isProblem: false };
}

function problem(text: string): Notice {
  return { text, isProblem: true };
}

function keepUnlessText(text: string, notice: Notice): Notice | undefined {
  return notice.text === text ? undefined : notice;
}

/** Confirmations disappear on their own; problems stay until dismissed so they cannot be missed. */
function expireNewInfo(
  before: Notice | undefined,
  after: Notice | undefined,
): readonly Effect[] {
  if (after === undefined || after.isProblem || isSameNotice(before, after))
    return [];
  return [delay(6000, actions.appNoticeExpired(after.text))];
}

function isSameNotice(before: Notice | undefined, after: Notice): boolean {
  return (
    before !== undefined &&
    before.text === after.text &&
    before.isProblem === after.isProblem
  );
}

/** For an address that names a part of its page, such as `/settings#note-colors`, focuses that part, which brings it into view. */
function sectionFocus(hash: string): Effect[] {
  const elementId = hash.slice(1);
  return elementId === "" ? [] : [focus(elementId)];
}
