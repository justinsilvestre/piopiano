/**
 * The library's filter chips: what is open on screen and how a tap changes the selection.
 * The page owns the selection and passes it in; `update` hands back a new selection when one should apply.
 */

import { ActionType } from "#state/app/actionType.ts";
import type { AppAction } from "#state/app/appAction.ts";
import { actions } from "#state/app/appAction.ts";
import type { Subscription } from "#state/app/subscription.ts";
import type { Selection } from "#state/library/facets.ts";
import * as Facets from "#state/library/facets.ts";
import * as Chip from "#state/page/libraryFilterChip.ts";
import type { Place } from "#state/page/libraryFiltersActions.ts";
import type * as LibraryFiltersModel from "#state/page/libraryFiltersModel.ts";
import type { Panel } from "#state/page/libraryFiltersModel.ts";
import { composerListId } from "#state/page/libraryFiltersModel.ts";

/** Which sheet or list is open, and the text typed in the search over composers. */
export type Model = LibraryFiltersModel.Model;

/** What the chips show besides the selection: the count on every chip, how many pieces match and how many collections they belong to, how many of the user's own pieces a chosen grade hides, and whether to offer the Pieces facet. */
export type Options = LibraryFiltersModel.Options;

export const init: Model = {
  open: undefined,
  composerSearch: "",
  swipeStart: undefined,
};

/** The distance in pixels a sheet must be swiped down to close. */
const swipeToClose = 60;

export function update(
  action: AppAction,
  selection: Selection,
  model: Model,
): readonly [Model, Selection | undefined] {
  switch (action.type) {
    case ActionType.LIBRARY_FILTERS_CHIP_PRESSED:
      return [model, Chip.choose(action.chip, selection)];
    case ActionType.LIBRARY_FILTERS_COMPOSER_PICKED:
      return [closed(model), { ...selection, composer: action.composer }];
    case ActionType.LIBRARY_FILTERS_HARDER_PASSAGES_CHECKED:
      return [model, { ...selection, leaveOutHarderPassages: action.leftOut }];
    case ActionType.LIBRARY_FILTERS_FACET_CLEARED:
      return [model, Facets.clear(action.facet, selection)];
    case ActionType.LIBRARY_FILTERS_CLEAR_ALL_PRESSED:
      return [model, Facets.none];
    case ActionType.LIBRARY_FILTERS_SHEET_OPENED:
      return [opened({ kind: "Sheet", value: action.facet }, model), undefined];
    case ActionType.LIBRARY_FILTERS_COMPOSER_LIST_TOGGLED:
      if (model.open?.kind === "ComposerList")
        return [closed(model), undefined];
      return [opened({ kind: "ComposerList" }, model), undefined];
    case ActionType.LIBRARY_FILTERS_COMPOSER_SEARCH_CHANGED:
      return [{ ...model, composerSearch: action.typed }, undefined];
    case ActionType.LIBRARY_FILTERS_SWIPE_STARTED:
      return [{ ...model, swipeStart: action.y }, undefined];
    case ActionType.LIBRARY_FILTERS_SWIPE_ENDED:
      if (
        model.swipeStart !== undefined &&
        action.y - model.swipeStart > swipeToClose
      )
        return [closed(model), undefined];
      return [{ ...model, swipeStart: undefined }, undefined];
    case ActionType.LIBRARY_FILTERS_CLOSED:
      return [closed(model), undefined];
    default:
      return [model, undefined];
  }
}

function opened(panel: Panel, model: Model): Model {
  return { ...model, open: panel, composerSearch: "", swipeStart: undefined };
}

function closed(model: Model): Model {
  return { ...model, open: undefined, swipeStart: undefined };
}

/** Closes an open sheet or list on Escape, and the A–Z list of composers on a press outside it. */
export function subscriptions(
  model: Model,
  place: Place,
): readonly Subscription[] {
  const escapeKey = {
    type: "keyDown",
    key: "Escape",
    action: actions.libraryFiltersClosed(place),
  } as const;
  if (model.open?.kind === "ComposerList")
    return [
      escapeKey,
      {
        type: "mouseDownOutside",
        elementId: composerListId,
        action: actions.libraryFiltersClosed(place),
      },
    ];
  if (model.open?.kind === "Sheet") return [escapeKey];
  return [];
}
