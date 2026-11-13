/**
 * The first screen: the user's pieces, today's training, the practice calendar, and pieces suggested at the user's grade.
 * On a first visit, with nothing added, opened, or practiced, a welcome takes the place of the list and the suggestions.
 */

import { ActionType } from "#state/app/actionType.ts";
import type { AppAction } from "#state/app/appAction.ts";
import { actions } from "#state/app/appAction.ts";
import { dispatch } from "#state/app/effect.ts";
import type { Subscription } from "#state/app/subscription.ts";
import { type Update, updated } from "#state/app/updated.ts";
import * as Outgoing from "#state/bridge/outgoing.ts";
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

/** Updates Home, given the current settings. */
export function update(
  settings: Settings,
  action: AppAction,
  model: Model,
): Update<Model> {
  if (
    (isOwnPiecesAction(action) || isLibraryDetailsAction(action)) &&
    action.place === "home"
  ) {
    const [own, effects] = OwnPieces.update(action, model.own);
    return updated({ ...model, own }, ...effects);
  }
  switch (action.type) {
    case ActionType.HOME_MENU_TOGGLED:
      return updated({
        ...model,
        openMenu: model.openMenu === action.menu ? undefined : action.menu,
      });
    case ActionType.HOME_MENU_CLOSED:
      return updated({ ...model, openMenu: undefined });
    case ActionType.HOME_LIST_CHOSEN:
      return updated(
        { ...model, openMenu: undefined, pages: 1 },
        dispatch(
          actions.homeSaveSettingsRequested({
            ...settings,
            homeList: action.list,
          }),
        ),
      );
    case ActionType.HOME_GRADE_CHOSEN:
      return updated(
        { ...model, openMenu: undefined },
        dispatch(
          actions.homeSaveSettingsRequested({
            ...settings,
            suggestionGrade: action.grade,
          }),
        ),
      );
    case ActionType.HOME_MORE_PRESSED:
      return updated({ ...model, pages: model.pages + 1 });
    case ActionType.HOME_IMPORT_PRESSED:
      return updated(model, Outgoing.pickScores());
    default:
      return updated(model);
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
