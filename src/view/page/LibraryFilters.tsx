/** The library's filter chips: what is open on screen and how a tap changes the selection. */
import type { Selection } from "#state/library/facets.ts";
import type { Model, Options } from "#state/page/libraryFilters.ts";
import type { Place } from "#state/page/libraryFiltersActions.ts";
import { LibraryFiltersView } from "#view/page/LibraryFiltersView.tsx";

/**
 * A row of chips per facet on wide screens, and on phones a row of facet buttons that each open a bottom sheet.
 * Both are rendered; the style sheet shows one of them by the width of the screen.
 */
export function LibraryFilters({
  options,
  selection,
  model,
  place,
}: {
  options: Options;
  selection: Selection;
  model: Model;
  place: Place;
}) {
  return (
    <LibraryFiltersView
      options={options}
      selection={selection}
      model={model}
      place={place}
    />
  );
}
