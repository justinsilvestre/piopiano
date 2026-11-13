import { ActionType } from "#state/app/actionType.ts";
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
};

export type LibraryAction = ReturnType<
  (typeof libraryActions)[keyof typeof libraryActions]
>;

export const isLibraryAction = (action: {
  type: string;
}): action is LibraryAction => action.type.startsWith("library/");
