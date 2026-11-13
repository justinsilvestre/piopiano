import type { AppAction } from "#state/app/appAction.ts";
import { actions } from "#state/app/appAction.ts";
import { dispatch } from "#state/app/effect.ts";
import * as Facets from "#state/library/facets.ts";
import * as Library from "#state/page/library.ts";
import * as LibraryModel from "#state/page/libraryModel.ts";
import type { LibraryQuery } from "#state/route.ts";
import * as Route from "#state/route.ts";

const query: LibraryQuery = Route.defaultQuery;

const byTitle: LibraryQuery = { ...query, sort: "Title" };

function effectsOf(action: AppAction) {
  return Library.update(query, action, Library.init)[1];
}

function modelAfter(libraryActions: readonly AppAction[]): Library.Model {
  let model = Library.init;
  for (const action of libraryActions)
    model = Library.update(query, action, model)[0];
  return model;
}

describe("Page.Library", () => {
  describe("update", () => {
    it("pushes the query a chip chooses", () => {
      expect(
        effectsOf(
          actions.libraryFiltersChipPressed(
            { kind: "GradeChip", value: 2 },
            "library",
          ),
        ),
      ).toEqual([
        dispatch(
          actions.libraryNavigateRequested(
            { ...query, selection: { ...Facets.none, grade: 2 } },
            "Push",
          ),
        ),
      ]);
    });

    it("pushes a chosen sort", () => {
      expect(effectsOf(actions.libraryQueryChosen(byTitle))).toEqual([
        dispatch(actions.libraryNavigateRequested(byTitle, "Push")),
      ]);
    });

    it("closes the sort menu once a sort is chosen", () => {
      expect(
        modelAfter([
          actions.librarySortMenuToggled(),
          actions.libraryQueryChosen(byTitle),
        ]).sortMenuOpen,
      ).toEqual(false);
    });
  });

  describe("paging", () => {
    it("shows another page for the same query", () => {
      expect(
        LibraryModel.pagesShown(
          query,
          modelAfter([
            actions.libraryMorePressed(query),
            actions.libraryMorePressed(query),
          ]),
        ),
      ).toEqual(3);
    });

    it("starts again at one page for another query", () => {
      expect(
        LibraryModel.pagesShown(
          byTitle,
          modelAfter([actions.libraryMorePressed(query)]),
        ),
      ).toEqual(1);
    });
  });
});
