/** The state of the Library, shared by its update and its views. */
import { equals } from "#core/equals.ts";
import * as LibraryFilters from "#state/page/libraryFilters.ts";
import * as OwnPieces from "#state/page/ownPieces.ts";
import type { LibraryQuery } from "#state/route.ts";

/**
 * `own` holds the state of the actions on the user's own pieces.
 * `paging` counts the pages of the list shown for the query it was made for; any other query starts again at one page.
 */
export type Model = Readonly<{
  own: OwnPieces.Model;
  filters: LibraryFilters.Model;
  sortMenuOpen: boolean;
  paging: Readonly<{ query: LibraryQuery | undefined; pages: number }>;
}>;

export const init: Model = {
  own: OwnPieces.init,
  filters: LibraryFilters.init,
  sortMenuOpen: false,
  paging: { query: undefined, pages: 1 },
};

/** How many pages of the list to show for a query. */
export function pagesShown(query: LibraryQuery, model: Model): number {
  return equals(model.paging.query, query) ? model.paging.pages : 1;
}
