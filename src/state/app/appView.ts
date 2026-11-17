/** What the app's view shows besides its markup: the document's title and the class that picks the appearance. */
import type { AppState } from "#state/app/appState.ts";
import * as Collection from "#state/page/collection.ts";
import type { Appearance } from "#state/settings.ts";

export function pageTitle(model: AppState): string {
  const { route, piece } = model;
  switch (route.kind) {
    case "PieceRoute":
    case "ScaleItemRoute":
      return piece === undefined
        ? "piopiano"
        : `${piece.piece.title} · piopiano`;
    case "ScalesRoute":
      return "Scales · piopiano";
    case "ScalesExerciseRoute":
      return "Scales exercise · piopiano";
    case "ScalesSamplesRoute":
      return "Example scales · piopiano";
    case "CollectionRoute": {
      const title = Collection.title(model.session, model.collection);
      return title === undefined ? "piopiano" : `${title} · piopiano`;
    }
    case "HomeRoute":
      return "Home · piopiano";
    case "LibraryRoute":
      return "Library · piopiano";
    case "SettingsRoute":
      return "Settings · piopiano";
    case "SightReadingRoute":
      return "Sight-reading · piopiano";
    case "ExerciseRoute":
      return "Exercise · piopiano";
    case "ExerciseSamplesRoute":
      return "Example exercises · piopiano";
    case "HarmonicAnalysisRoute":
      return "Harmonic analysis · piopiano";
    case "PieceAnalysisRoute": {
      const opened = model.harmonicAnalysis.prepared?.opened;
      return opened?.kind === "Piece"
        ? `Harmonic analysis of ${opened.piece.title} · piopiano`
        : "Harmonic analysis · piopiano";
    }
    case "NotFoundRoute":
      return "piopiano";
  }
}

export function appearanceClass(appearance: Appearance): string {
  switch (appearance) {
    case "System":
      return "";
    case "Light":
      return "theme-light";
    case "Dark":
      return "theme-dark";
  }
}
