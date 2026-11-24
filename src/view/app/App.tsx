import clsx from "clsx";
import { type ReactNode, useEffect } from "react";
import { actions } from "#state/app/appAction.ts";
import {
  type AppState,
  isReady,
  type Notice,
  queryOf,
} from "#state/app/appState.ts";
import { appearanceClass, pageTitle } from "#state/app/appView.ts";
import type { Place } from "#state/page/appHeader.ts";
import * as Preparing from "#state/page/preparing.ts";
import * as Route from "#state/route.ts";
import * as Session from "#state/session.ts";
import * as Indexing from "#state/sightReading/indexing.ts";
import { useAppDispatch, useAppSelector } from "#view/app/hooks.ts";
import { AppHeader } from "#view/page/AppHeader.tsx";
import { Collection } from "#view/page/Collection.tsx";
import { ExerciseSamplesView } from "#view/page/ExerciseSamplesView.tsx";
import { ExerciseView } from "#view/page/ExerciseView.tsx";
import { Home } from "#view/page/Home.tsx";
import { HarmonicAnalysisView } from "#view/page/harmonicAnalysis/HarmonicAnalysisView.tsx";
import { Library } from "#view/page/Library.tsx";
import { PieceView } from "#view/page/PieceView.tsx";
import { Preparing as PreparingDialog } from "#view/page/Preparing.tsx";
import { ScalesExerciseView } from "#view/page/ScalesExerciseView.tsx";
import { ScalesSamplesView } from "#view/page/ScalesSamplesView.tsx";
import { ScalesView } from "#view/page/ScalesView.tsx";
import { Settings } from "#view/page/Settings.tsx";
import { SightReadingView } from "#view/page/SightReadingView.tsx";

/** The whole app: the notice, if any, and the page for the current route once the user's library has loaded. */
export function App() {
  // The whole view is drawn from the whole state.
  const model = useAppSelector((state) => state, {
    devModeChecks: { identityFunctionCheck: "never" },
  });
  const title = pageTitle(model);
  useEffect(() => {
    document.title = title;
  }, [title]);
  return (
    <div
      className={`app ${appearanceClass(model.session.data.settings.appearance)}`}
    >
      <NoticeBanner notice={model.notice} />
      {isReady(model) ? (
        <PageBehindPreparing model={model} />
      ) : (
        <p className="loading">Loading your library…</p>
      )}
    </div>
  );
}

/** The page, kept out of reach behind the progress dialog while the user's own pieces are prepared. */
function PageBehindPreparing({ model }: { model: AppState }) {
  const [analysing] = model.analysing;
  const progress = Preparing.progress(
    analysing && Indexing.pieceIdOf(analysing),
    Session.ownPiecesWaitingForAnalysis(model.session),
  );
  // The page keeps the same place in the document either way, so that closing the dialog does not rebuild it.
  return (
    <div className="app-page">
      <div className="app-page" inert={progress !== undefined}>
        <Page model={model} />
      </div>
      {progress && <PreparingDialog progress={progress} />}
    </div>
  );
}

function Page({ model }: { model: AppState }) {
  const { route, session, instrumentBadge } = model;
  switch (route.kind) {
    case "HomeRoute":
      return (
        <WithHeader place="AtHome" model={model}>
          <Home session={session} model={model.home} />
        </WithHeader>
      );
    case "LibraryRoute":
      return (
        <WithHeader place="AtLibrary" model={model}>
          <Library
            session={session}
            query={queryOf(route)}
            model={model.library}
          />
        </WithHeader>
      );
    case "CollectionRoute":
      return (
        <WithHeader place="AtCollection" model={model}>
          <Collection
            session={session}
            libraryPath={Route.toPath({
              kind: "LibraryRoute",
              ...model.libraryQuery,
            })}
            query={route.query}
            model={model.collection}
          />
        </WithHeader>
      );
    case "SettingsRoute":
      return <Settings session={session} model={model.settings} />;
    case "PieceRoute":
      return model.piece === undefined ? (
        <p className="loading">Loading the score…</p>
      ) : (
        <PieceView
          session={session}
          badge={instrumentBadge}
          model={model.piece}
        />
      );
    case "SightReadingRoute":
      return (
        <SightReadingView
          session={session}
          badge={instrumentBadge}
          model={model.sightReading}
        />
      );
    case "ExerciseRoute":
      if (model.exercise !== undefined)
        return <ExerciseView session={session} model={model.exercise} />;
      return Session.isPreparingExercises(session) ? (
        <p className="loading" role="status">
          Preparing exercises…
        </p>
      ) : null;
    case "ExerciseSamplesRoute":
      return (
        <ExerciseSamplesView session={session} model={model.exerciseSamples} />
      );
    case "ScalesRoute":
      return <ScalesView session={session} badge={instrumentBadge} />;
    case "ScalesExerciseRoute":
      return model.scalesExercise === undefined ? null : (
        <ScalesExerciseView session={session} model={model.scalesExercise} />
      );
    case "ScaleItemRoute":
      if (model.piece !== undefined)
        return (
          <PieceView
            session={session}
            badge={instrumentBadge}
            model={model.piece}
          />
        );
      return <NotFound />;
    case "ScalesSamplesRoute":
      return <ScalesSamplesView model={model.scalesSamples} />;
    case "HarmonicAnalysisRoute":
    case "PieceAnalysisRoute":
      return <HarmonicAnalysisView model={model.harmonicAnalysis} />;
    case "NotFoundRoute":
      return <NotFound />;
  }
}

function NotFound() {
  return (
    <main className="page">
      <h1>Not found</h1>
      <a className="button" href="/">
        Back to Home
      </a>
    </main>
  );
}

/**
 * Puts the app header above a page. The header keeps the same place in the document on every page that has it,
 * so that the search field keeps its focus when typing in it opens the Library.
 */
function WithHeader({
  place,
  model,
  children,
}: {
  place: Place;
  model: AppState;
  children: ReactNode;
}) {
  return (
    <div className="app-shell">
      <AppHeader
        midi={model.session.midi}
        badge={model.instrumentBadge}
        place={place}
        libraryQuery={model.libraryQuery}
      />
      {children}
    </div>
  );
}

function NoticeBanner({ notice }: { notice: Notice | undefined }) {
  const dispatch = useAppDispatch();
  if (notice === undefined) return null;
  const { text, isProblem } = notice;
  return (
    <div
      className={clsx("notice", isProblem && "notice-problem")}
      role={isProblem ? "alert" : "status"}
    >
      <span>{text}</span>
      <button
        type="button"
        className="button button-quiet"
        onClick={() => dispatch(actions.appNoticeDismissed())}
        aria-label="Dismiss"
      >
        ✕
      </button>
    </div>
  );
}
