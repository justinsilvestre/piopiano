import { ActionType } from "#state/app/actionType.ts";
import type { LibraryQuery } from "#state/route.ts";

/** The actions of a collection's page. */
export const collectionActions = {
  collectionQueryChosen: (query: LibraryQuery) =>
    ({ type: ActionType.COLLECTION_QUERY_CHOSEN, query }) as const,
  collectionSortMenuToggled: () =>
    ({ type: ActionType.COLLECTION_SORT_MENU_TOGGLED }) as const,
  collectionSortMenuClosed: () =>
    ({ type: ActionType.COLLECTION_SORT_MENU_CLOSED }) as const,
  collectionMorePressed: (query: LibraryQuery) =>
    ({ type: ActionType.COLLECTION_MORE_PRESSED, query }) as const,
  /** Asks to show the collection with another query, as a new entry in the browser's history. */
  collectionNavigateRequested: (query: LibraryQuery) =>
    ({ type: ActionType.COLLECTION_NAVIGATE_REQUESTED, query }) as const,
};

export type CollectionAction = ReturnType<
  (typeof collectionActions)[keyof typeof collectionActions]
>;

export const isCollectionAction = (action: {
  type: string;
}): action is CollectionAction => action.type.startsWith("collection/");
