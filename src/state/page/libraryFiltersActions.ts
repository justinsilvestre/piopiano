import { ActionType } from "#state/app/actionType.ts";
import type { Facet } from "#state/library/facets.ts";
import type { Chip } from "#state/page/libraryFilterChip.ts";

/** Where the filter chips are shown, so that each page reacts only to its own. */
export type Place = "library" | "collection";

/** The actions of the library's filter chips. */
export const libraryFiltersActions = {
  libraryFiltersChipPressed: (chip: Chip, place: Place) =>
    ({ type: ActionType.LIBRARY_FILTERS_CHIP_PRESSED, chip, place }) as const,
  libraryFiltersComposerPicked: (composer: string, place: Place) =>
    ({
      type: ActionType.LIBRARY_FILTERS_COMPOSER_PICKED,
      composer,
      place,
    }) as const,
  libraryFiltersHarderPassagesChecked: (leftOut: boolean, place: Place) =>
    ({
      type: ActionType.LIBRARY_FILTERS_HARDER_PASSAGES_CHECKED,
      leftOut,
      place,
    }) as const,
  libraryFiltersFacetCleared: (facet: Facet, place: Place) =>
    ({ type: ActionType.LIBRARY_FILTERS_FACET_CLEARED, facet, place }) as const,
  libraryFiltersClearAllPressed: (place: Place) =>
    ({ type: ActionType.LIBRARY_FILTERS_CLEAR_ALL_PRESSED, place }) as const,
  libraryFiltersSheetOpened: (facet: Facet, place: Place) =>
    ({ type: ActionType.LIBRARY_FILTERS_SHEET_OPENED, facet, place }) as const,
  libraryFiltersComposerListToggled: (place: Place) =>
    ({
      type: ActionType.LIBRARY_FILTERS_COMPOSER_LIST_TOGGLED,
      place,
    }) as const,
  libraryFiltersComposerSearchChanged: (typed: string, place: Place) =>
    ({
      type: ActionType.LIBRARY_FILTERS_COMPOSER_SEARCH_CHANGED,
      typed,
      place,
    }) as const,
  libraryFiltersSwipeStarted: (y: number, place: Place) =>
    ({ type: ActionType.LIBRARY_FILTERS_SWIPE_STARTED, y, place }) as const,
  libraryFiltersSwipeEnded: (y: number, place: Place) =>
    ({ type: ActionType.LIBRARY_FILTERS_SWIPE_ENDED, y, place }) as const,
  libraryFiltersClosed: (place: Place) =>
    ({ type: ActionType.LIBRARY_FILTERS_CLOSED, place }) as const,
};

export type LibraryFiltersAction = ReturnType<
  (typeof libraryFiltersActions)[keyof typeof libraryFiltersActions]
>;

export const isLibraryFiltersAction = (action: {
  type: string;
}): action is LibraryFiltersAction => action.type.startsWith("libraryFilters/");
