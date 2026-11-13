/**
 * The Library: every piece, built in and the user's own, narrowed and ordered by the query in the URL.
 * The user's own pieces can be added, edited, and deleted here; built-in pieces cannot.
 */
import { ActionType } from "#state/app/actionType.ts";
import type { AppAction } from "#state/app/appAction.ts";
import { actions } from "#state/app/appAction.ts";
import { type PageUpdate, pageUpdated } from "#state/app/pageUpdate.ts";
import type { Subscription } from "#state/app/subscription.ts";
import * as BridgeEffect from "#state/bridge/bridgeEffect.ts";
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

/** What the Library asks of the app: to show another query, and what its own pieces ask. */
export type AppRequest =
  | {
      readonly kind: "Navigate";
      readonly query: LibraryQuery;
      readonly history: History;
    }
  | OwnPieces.AppRequest;

/** Updates the Library showing the given query. */
export function update(
  query: LibraryQuery,
  action: AppAction,
  model: Model,
): PageUpdate<Model, AppRequest> {
  if (isLibraryFiltersAction(action) && action.place === "library")
    return updateFilters(query, action, model);
  if (
    (isOwnPiecesAction(action) || isLibraryDetailsAction(action)) &&
    action.place === "library"
  ) {
    const [own, effects, requests] = OwnPieces.update(action, model.own);
    return pageUpdated({ ...model, own }, effects, requests);
  }
  switch (action.type) {
    case ActionType.LIBRARY_QUERY_CHOSEN:
      return pageUpdated(
        { ...model, sortMenuOpen: false },
        [],
        [{ kind: "Navigate", query: action.query, history: "Push" }],
      );
    case ActionType.LIBRARY_SORT_MENU_TOGGLED:
      return pageUpdated({ ...model, sortMenuOpen: !model.sortMenuOpen });
    case ActionType.LIBRARY_SORT_MENU_CLOSED:
      return pageUpdated({ ...model, sortMenuOpen: false });
    case ActionType.LIBRARY_MORE_PRESSED:
      return pageUpdated({
        ...model,
        paging: {
          query: action.query,
          pages: LibraryModel.pagesShown(action.query, model) + 1,
        },
      });
    case ActionType.LIBRARY_IMPORT_PRESSED:
      return pageUpdated(model, [BridgeEffect.pickScores()]);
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
    [
      {
        kind: "Navigate",
        query: { ...query, selection: chosen },
        history: "Push",
      },
    ],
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
