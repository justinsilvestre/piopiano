/**
 * The Library: every piece, built in and the user's own, narrowed and ordered by the query in the URL.
 * The user's own pieces can be added, edited, and deleted here; built-in pieces cannot.
 */
import { ActionType } from "#state/app/actionType.ts";
import type { AppAction } from "#state/app/appAction.ts";
import { actions } from "#state/app/appAction.ts";
import { dispatch } from "#state/app/effect.ts";
import type { Subscription } from "#state/app/subscription.ts";
import type { Update } from "#state/app/updated.ts";
import { updated } from "#state/app/updated.ts";
import * as Outgoing from "#state/bridge/outgoing.ts";
import { isLibraryDetailsAction } from "#state/page/libraryDetailsActions.ts";
import * as LibraryFilters from "#state/page/libraryFilters.ts";
import { isLibraryFiltersAction } from "#state/page/libraryFiltersActions.ts";
import * as LibraryModel from "#state/page/libraryModel.ts";
import * as SortMenu from "#state/page/librarySortMenu.ts";
import * as OwnPieces from "#state/page/ownPieces.ts";
import { isOwnPiecesAction } from "#state/page/ownPiecesActions.ts";
import type { LibraryQuery } from "#state/route.ts";

export type Model = LibraryModel.Model;

export type History = "Push" | "Replace";

export const init: Model = LibraryModel.init;

/** Updates the Library showing the given query. */
export function update(
  query: LibraryQuery,
  action: AppAction,
  model: Model,
): Update<Model> {
  if (isLibraryFiltersAction(action) && action.place === "library")
    return updateFilters(query, action, model);
  if (
    (isOwnPiecesAction(action) || isLibraryDetailsAction(action)) &&
    action.place === "library"
  ) {
    const [own, effects] = OwnPieces.update(action, model.own);
    return updated({ ...model, own }, ...effects);
  }
  switch (action.type) {
    case ActionType.LIBRARY_QUERY_CHOSEN:
      return updated(
        { ...model, sortMenuOpen: false },
        dispatch(actions.libraryNavigateRequested(action.query, "Push")),
      );
    case ActionType.LIBRARY_SORT_MENU_TOGGLED:
      return updated({ ...model, sortMenuOpen: !model.sortMenuOpen });
    case ActionType.LIBRARY_SORT_MENU_CLOSED:
      return updated({ ...model, sortMenuOpen: false });
    case ActionType.LIBRARY_MORE_PRESSED:
      return updated({
        ...model,
        paging: {
          query: action.query,
          pages: LibraryModel.pagesShown(action.query, model) + 1,
        },
      });
    case ActionType.LIBRARY_IMPORT_PRESSED:
      return updated(model, Outgoing.pickScores());
    default:
      return updated(model);
  }
}

function updateFilters(
  query: LibraryQuery,
  action: AppAction,
  model: Model,
): Update<Model> {
  const [filters, chosen] = LibraryFilters.update(
    action,
    query.selection,
    model.filters,
  );
  if (chosen === undefined) return updated({ ...model, filters });
  return updated(
    { ...model, filters },
    dispatch(
      actions.libraryNavigateRequested({ ...query, selection: chosen }, "Push"),
    ),
  );
}

/** Closes the open sheet, list, or menu on Escape, and the lists that drop down on a press outside them. Escape also cancels the details dialog. */
export function subscriptions(model: Model): readonly Subscription[] {
  return [
    ...LibraryFilters.subscriptions(model.filters, "library"),
    ...OwnPieces.subscriptions(model.own, "library"),
    ...SortMenu.subscriptions(
      actions.librarySortMenuClosed(),
      model.sortMenuOpen,
    ),
  ];
}
