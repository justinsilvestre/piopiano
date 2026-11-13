import { actions } from "#state/app/appAction.ts";
import type { Selection } from "#state/library/facets.ts";
import * as Facets from "#state/library/facets.ts";
import type { Model } from "#state/page/libraryFilters.ts";
import * as LibraryFilters from "#state/page/libraryFilters.ts";
import type { Panel } from "#state/page/libraryFiltersModel.ts";

const none: Selection = Facets.none;

function withOpen(panel: Panel): Model {
  return { open: panel, composerSearch: "", swipeStart: undefined };
}

function swiped(distance: number): Model {
  const started = LibraryFilters.update(
    actions.libraryFiltersSwipeStarted(100, "library"),
    none,
    withOpen({ kind: "Sheet", value: "PeriodFacet" }),
  )[0];
  return LibraryFilters.update(
    actions.libraryFiltersSwipeEnded(100 + distance, "library"),
    none,
    started,
  )[0];
}

describe("Page.LibraryFilters", () => {
  describe("update", () => {
    describe("when a chip is pressed", () => {
      const pressed = actions.libraryFiltersChipPressed(
        { kind: "PeriodChip", value: "Baroque" },
        "library",
      );

      it("returns the new selection", () => {
        expect(
          LibraryFilters.update(pressed, none, LibraryFilters.init)[1],
        ).toEqual({ ...none, period: "Baroque" });
      });

      it("keeps a sheet open", () => {
        expect(
          LibraryFilters.update(
            pressed,
            none,
            withOpen({ kind: "Sheet", value: "PeriodFacet" }),
          )[0].open,
        ).toEqual({ kind: "Sheet", value: "PeriodFacet" });
      });
    });

    describe("when a composer is picked from the A–Z list", () => {
      const picked = actions.libraryFiltersComposerPicked(
        "Erik Satie",
        "library",
      );

      it("selects the composer", () => {
        expect(
          LibraryFilters.update(
            picked,
            none,
            withOpen({ kind: "ComposerList" }),
          )[1],
        ).toEqual({ ...none, composer: "Erik Satie" });
      });

      it("closes the list", () => {
        expect(
          LibraryFilters.update(
            picked,
            none,
            withOpen({ kind: "ComposerList" }),
          )[0].open,
        ).toEqual(undefined);
      });
    });

    describe("when Clear all is pressed", () => {
      it("clears everything", () => {
        expect(
          LibraryFilters.update(
            actions.libraryFiltersClearAllPressed("library"),
            { ...none, grade: 3, search: "waltz" },
            LibraryFilters.init,
          )[1],
        ).toEqual(none);
      });
    });

    describe("when the A–Z list is toggled", () => {
      const toggled = actions.libraryFiltersComposerListToggled("library");

      it("opens it with an empty search", () => {
        expect(
          LibraryFilters.update(toggled, none, {
            open: undefined,
            composerSearch: "gr",
            swipeStart: undefined,
          })[0],
        ).toEqual(withOpen({ kind: "ComposerList" }));
      });

      it("closes it when it is open", () => {
        expect(
          LibraryFilters.update(
            toggled,
            none,
            withOpen({ kind: "ComposerList" }),
          )[0].open,
        ).toEqual(undefined);
      });
    });

    describe("when a sheet is swiped", () => {
      it("closes it after a long swipe down", () => {
        expect(swiped(80).open).toEqual(undefined);
      });

      it("keeps it open after a short swipe", () => {
        expect(swiped(30).open).toEqual({
          kind: "Sheet",
          value: "PeriodFacet",
        });
      });

      it("keeps it open after a swipe up", () => {
        expect(swiped(-80).open).toEqual({
          kind: "Sheet",
          value: "PeriodFacet",
        });
      });
    });
  });
});
