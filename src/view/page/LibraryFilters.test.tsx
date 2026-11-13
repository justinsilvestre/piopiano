// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import { render } from "@testing-library/react";
import { Provider } from "react-redux";
import type { Selection } from "#state/library/facets.ts";
import * as Facets from "#state/library/facets.ts";
import type { Options } from "#state/page/libraryFilters.ts";
import * as LibraryFilters from "#state/page/libraryFilters.ts";
import { LibraryFilters as LibraryFiltersView } from "#view/page/LibraryFilters.tsx";

const none: Selection = Facets.none;

const options: Options = {
  counts: {
    sources: [
      [undefined, 1008],
      ["Yours", 0],
      ["BuiltIn", 1008],
    ],
    grades: [
      [0, 78],
      [1, 0],
    ],
    periods: [["Baroque", 168]],
    genres: [],
    composers: [1, 2, 3, 4, 5, 6, 7, 8, 9].map(
      (index) => [`Composer ${index}`, 10 - index] as const,
    ),
  },
  summary: { pieces: 38, collections: 9 },
  hiddenForUnknownGrade: 0,
  withSourceFacet: true,
};

function rendered(selection: Selection): HTMLElement {
  const store = configureStore({ reducer: (state = null) => state });
  const { container } = render(
    <Provider store={store}>
      <LibraryFiltersView
        options={options}
        selection={selection}
        model={LibraryFilters.init}
        place="library"
      />
    </Provider>,
  );
  return container;
}

function rows(selection: Selection): Element {
  return rendered(selection).querySelector(".filter-rows") as Element;
}

describe("Page.LibraryFilters", () => {
  describe("view", () => {
    it("separates thousands in counts", () => {
      expect(rows(none).textContent).toContain("1,008");
    });

    it("disables a chip that would leave nothing", () => {
      expect(
        rows(none).querySelectorAll(".filter-chip:disabled").length,
      ).toEqual(2);
    });

    it("marks the selected chip as pressed", () => {
      const pressed = Array.from(
        rows({ ...none, period: "Baroque" }).querySelectorAll(
          '[aria-pressed="true"]',
        ),
      ).find((element) => element.textContent?.includes("Baroque"));
      expect(pressed?.classList.contains("filter-chip")).toEqual(true);
    });

    it("offers the A–Z list after the most common composers", () => {
      expect(rows(none).textContent).toContain("All 9 composers");
    });

    it("adds a selected composer outside the most common to the composer row", () => {
      const composerRow = rows({
        ...none,
        composer: "Composer 9",
      }).querySelector('[aria-label="Composer"]') as Element;
      expect(
        composerRow.querySelectorAll('[aria-pressed="true"]').length,
      ).toEqual(1);
    });

    it("shows no summary with nothing chosen", () => {
      expect(rows(none).textContent).not.toContain(
        "38 pieces in 9 collections",
      );
    });

    it("shows the summary once something is chosen", () => {
      expect(rows({ ...none, grade: 0 }).textContent).toContain(
        "38 pieces in 9 collections",
      );
    });

    it("offers to leave out harder passages once a grade is chosen", () => {
      expect(rows({ ...none, grade: 0 }).textContent).toContain(
        "Leave out pieces with harder passages",
      );
    });

    it("labels a chosen facet on phones", () => {
      const bar = rendered({ ...none, grade: 4 }).querySelector(
        ".filter-bar",
      ) as Element;
      expect(bar.textContent).toContain("Grade 4");
    });
  });
});
