/**
 * A built-in collection's page: its title, credit, grade range, progress, and description, then its pieces under the same chips and sort as the library.
 * The chips and sort live in the URL, so they arrive with the link from the library.
 */

import { equals } from "#core/equals.ts";
import { ActionType } from "#state/app/actionType.ts";
import type { AppAction } from "#state/app/appAction.ts";
import { actions } from "#state/app/appAction.ts";
import { type PageUpdate, pageUpdated } from "#state/app/pageUpdate.ts";
import type { Subscription } from "#state/app/subscription.ts";
import type * as Collection from "#state/library/collection.ts";
import type { Credit } from "#state/library/sort.ts";
import * as LibraryFilters from "#state/page/libraryFilters.ts";
import { isLibraryFiltersAction } from "#state/page/libraryFiltersActions.ts";
import * as SortMenu from "#state/page/librarySortMenu.ts";
import type { LibraryQuery } from "#state/route.ts";
import type { Session } from "#state/session.ts";

/**
 * `id` names the collection shown. `paging` counts the pages of the list shown for the query it was made for; any other query starts again at one page.
 */
export type Model = Readonly<{
  id: string;
  filters: LibraryFilters.Model;
  sortMenuOpen: boolean;
  paging: Readonly<{ query: LibraryQuery | undefined; pages: number }>;
}>;

/** What a collection's page asks of the app: to show the collection with another query. */
export type AppRequest = {
  readonly kind: "Navigate";
  readonly query: LibraryQuery;
};

export const piecesPerPage = 50;

export function init(id: string): Model {
  return {
    id,
    filters: LibraryFilters.init,
    sortMenuOpen: false,
    paging: { query: undefined, pages: 1 },
  };
}

/** Updates the collection showing the given query. */
export function update(
  query: LibraryQuery,
  action: AppAction,
  model: Model,
): PageUpdate<Model, AppRequest> {
  if (isLibraryFiltersAction(action) && action.place === "collection")
    return updateFilters(query, action, model);
  switch (action.type) {
    case ActionType.COLLECTION_QUERY_CHOSEN:
      return pageUpdated(
        { ...model, sortMenuOpen: false },
        [],
        [{ kind: "Navigate", query: action.query }],
      );
    case ActionType.COLLECTION_SORT_MENU_TOGGLED:
      return pageUpdated({ ...model, sortMenuOpen: !model.sortMenuOpen });
    case ActionType.COLLECTION_SORT_MENU_CLOSED:
      return pageUpdated({ ...model, sortMenuOpen: false });
    case ActionType.COLLECTION_MORE_PRESSED:
      return pageUpdated({
        ...model,
        paging: {
          query: action.query,
          pages: pagesShown(action.query, model) + 1,
        },
      });
    default:
      return pageUpdated(model);
  }
}

function updateFilters(
  query: LibraryQuery,
  action: AppAction,
  model: Model,
): PageUpdate<Model, AppRequest> {
  const [filters, chosen] = LibraryFilters.update(
    action,
    query.selection,
    model.filters,
  );
  if (chosen === undefined) return pageUpdated({ ...model, filters });
  return pageUpdated(
    { ...model, filters },
    [],
    [{ kind: "Navigate", query: { ...query, selection: chosen } }],
  );
}

export function pagesShown(query: LibraryQuery, model: Model): number {
  return equals(model.paging.query, query) ? model.paging.pages : 1;
}

export function subscriptions(model: Model): readonly Subscription[] {
  return [
    ...LibraryFilters.subscriptions(model.filters, "collection"),
    ...SortMenu.subscriptions(
      actions.collectionSortMenuClosed(),
      model.sortMenuOpen,
    ),
  ];
}

/** The title of the collection shown, if there is one by that id. */
export function title(session: Session, model: Model): string | undefined {
  return find(session, model)?.title;
}

export function find(
  session: Session,
  model: Model,
): Collection.Collection | undefined {
  return session.collections.find((collection) => collection.id === model.id);
}

/** The composer or arranger every piece of a collection shares: "Schumann", or "arr. Bartók". */
export function creditText(credit: Credit): string {
  switch (credit.kind) {
    case "ComposedBy":
      return credit.value;
    case "ArrangedBy":
      return `arr. ${credit.value}`;
  }
}
