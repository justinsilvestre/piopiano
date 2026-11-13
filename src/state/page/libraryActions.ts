import { ActionType } from "#state/app/actionType.ts";
import type { History } from "#state/page/library.ts";
import type { LibraryQuery } from "#state/route.ts";

/** The actions of the Library. */
export const libraryActions = {
  libraryQueryChosen: (query: LibraryQuery) =>
    ({ type: ActionType.LIBRARY_QUERY_CHOSEN, query }) as const,
  librarySortMenuToggled: () =>
    ({ type: ActionType.LIBRARY_SORT_MENU_TOGGLED }) as const,
  librarySortMenuClosed: () =>
    ({ type: ActionType.LIBRARY_SORT_MENU_CLOSED }) as const,
  libraryMorePressed: (query: LibraryQuery) =>
    ({ type: ActionType.LIBRARY_MORE_PRESSED, query }) as const,
  libraryImportPressed: () =>
    ({ type: ActionType.LIBRARY_IMPORT_PRESSED }) as const,
  /** Asks to show the Library with another query, either as a new entry in the browser's history or in place of the current one. */
  libraryNavigateRequested: (query: LibraryQuery, history: History) =>
    ({ type: ActionType.LIBRARY_NAVIGATE_REQUESTED, query, history }) as const,
};

export type LibraryAction = ReturnType<
  (typeof libraryActions)[keyof typeof libraryActions]
>;

export const isLibraryAction = (action: {
  type: string;
}): action is LibraryAction => action.type.startsWith("library/");
