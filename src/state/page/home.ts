/**
 * The first screen: the user's pieces, today's training, the practice calendar, and pieces suggested at the user's grade.
 * On a first visit, with nothing added, opened, or practiced, a welcome takes the place of the list and the suggestions.
 */

import { ActionType } from "#state/app/actionType.ts";
import { type AppAction, actions } from "#state/app/appAction.ts";
import { type PageUpdate, pageUpdated } from "#state/app/pageUpdate.ts";
import type { Subscription } from "#state/app/subscription.ts";
import * as BridgeEffect from "#state/bridge/bridgeEffect.ts";
import * as Calendar from "#state/calendar.ts";
import type { Piece } from "#state/library/piece.ts";
import * as Suggestions from "#state/library/suggestions.ts";
import * as HomeMenu from "#state/page/homeMenu.ts";
import * as HomeModel from "#state/page/homeModel.ts";
import * as HomePieces from "#state/page/homePieces.ts";
import * as HomeSuggestions from "#state/page/homeSuggestions.ts";
import { isLibraryDetailsAction } from "#state/page/libraryDetailsActions.ts";
import type { Rows } from "#state/page/ownPieceRow.ts";
import * as OwnPieces from "#state/page/ownPieces.ts";
import { isOwnPiecesAction } from "#state/page/ownPiecesActions.ts";
import * as GradeEstimate from "#state/progress/gradeEstimate.ts";
import type { Settings } from "#state/settings.ts";

export type Model = HomeModel.Model;

export const init: Model = HomeModel.init;

/** What Home asks of the app: to keep the settings with the list or suggestion grade chosen, and what its own pieces ask. */
export type AppRequest =
  | { readonly kind: "SaveSettings"; readonly settings: Settings }
  | OwnPieces.AppRequest;

/** Updates Home, given the current settings. */
export function update(
  settings: Settings,
  action: AppAction,
  model: Model,
): PageUpdate<Model, AppRequest> {
  if (
    (isOwnPiecesAction(action) || isLibraryDetailsAction(action)) &&
    action.place === "home"
  ) {
    const [own, effects, requests] = OwnPieces.update(action, model.own);
    return pageUpdated({ ...model, own }, effects, requests);
  }
  switch (action.type) {
    case ActionType.HOME_MENU_TOGGLED:
      return pageUpdated({
        ...model,
        openMenu: model.openMenu === action.menu ? undefined : action.menu,
      });
    case ActionType.HOME_MENU_CLOSED:
      return pageUpdated({ ...model, openMenu: undefined });
    case ActionType.HOME_LIST_CHOSEN:
      return pageUpdated(
        { ...model, openMenu: undefined, pages: 1 },
        [],
        [
          {
            kind: "SaveSettings",
            settings: { ...settings, homeList: action.list },
          },
        ],
      );
    case ActionType.HOME_GRADE_CHOSEN:
      return pageUpdated(
        { ...model, openMenu: undefined },
        [],
        [
          {
            kind: "SaveSettings",
            settings: { ...settings, suggestionGrade: action.grade },
          },
        ],
      );
    case ActionType.HOME_MORE_PRESSED:
      return pageUpdated({ ...model, pages: model.pages + 1 });
    case ActionType.HOME_IMPORT_PRESSED:
      return pageUpdated(model, [BridgeEffect.pickScores()]);
    default:
      return pageUpdated(model);
  }
}

export function subscriptions(model: Model): readonly Subscription[] {
  return [
    ...OwnPieces.subscriptions(model.own, "home"),
    ...menuSubscriptions(model),
  ];
}

function menuSubscriptions(model: Model): readonly Subscription[] {
  switch (model.openMenu) {
    case "ListMenu":
      return HomeMenu.subscriptions(
        HomePieces.listMenuId,
        actions.homeMenuClosed(),
      );
    case "GradeMenu":
      return HomeMenu.subscriptions(
        HomeSuggestions.gradeMenuId,
        actions.homeMenuClosed(),
      );
    case undefined:
      return [];
  }
}

export function suggested(
  rows: Rows,
  pieces: readonly Piece[],
): HomeSuggestions.Suggested {
  const { session } = rows;
  const estimate = GradeEstimate.estimate(
    session.now,
    rows.found.grades,
    session.data.scales?.level,
    session.data.attempts,
  );
  const setting = session.data.settings.suggestionGrade;
  const lookups = {
    grades: rows.found.grades,
    progress: rows.found.progress,
    day: Calendar.dayNumber(Calendar.dayKey(session.zone, session.now)),
  } satisfies Suggestions.Lookups;
  return {
    setting,
    estimate,
    pieces: Suggestions.suggest(
      lookups,
      HomeSuggestions.gradeInUse(setting, estimate),
      pieces,
    ),
  };
}
