import { ActionType } from "#state/app/actionType.ts";
import type { HomeList } from "#state/library/homeList.ts";
import type { Menu } from "#state/page/homeModel.ts";
import type { Settings, SuggestionGrade } from "#state/settings.ts";

/** The actions of Home. */
export const homeActions = {
  homeMenuToggled: (menu: Menu) =>
    ({ type: ActionType.HOME_MENU_TOGGLED, menu }) as const,
  homeMenuClosed: () => ({ type: ActionType.HOME_MENU_CLOSED }) as const,
  homeListChosen: (list: HomeList) =>
    ({ type: ActionType.HOME_LIST_CHOSEN, list }) as const,
  homeGradeChosen: (grade: SuggestionGrade) =>
    ({ type: ActionType.HOME_GRADE_CHOSEN, grade }) as const,
  homeMorePressed: () => ({ type: ActionType.HOME_MORE_PRESSED }) as const,
  homeImportPressed: () => ({ type: ActionType.HOME_IMPORT_PRESSED }) as const,
  /** Asks the app to keep the settings with the list or the suggestion grade the user chose. */
  homeSaveSettingsRequested: (settings: Settings) =>
    ({ type: ActionType.HOME_SAVE_SETTINGS_REQUESTED, settings }) as const,
};

export type HomeAction = ReturnType<
  (typeof homeActions)[keyof typeof homeActions]
>;

export const isHomeAction = (action: { type: string }): action is HomeAction =>
  action.type.startsWith("home/");
