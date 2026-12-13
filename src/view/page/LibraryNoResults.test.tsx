// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import { render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import * as Facets from "#state/library/facets.ts";
import { LibraryNoResults } from "#view/page/LibraryNoResults.tsx";

function renderFor(search: string) {
  const store = configureStore({ reducer: (state = null) => state });
  render(
    <Provider store={store}>
      <LibraryNoResults
        onChoose={() => {}}
        selection={{ ...Facets.none, grade: 3, search }}
        gradeCounts={[]}
        relaxations={[]}
      />
    </Provider>,
  );
}

describe("Page.LibraryNoResults", () => {
  describe("when a typed search matches nothing", () => {
    it("offers to add pieces", () => {
      renderFor("how");
      expect(screen.getByRole("button", { name: "Add pieces" })).toBeTruthy();
    });
  });

  describe("when there is no search text", () => {
    it("leaves out the offer to add pieces", () => {
      renderFor("");
      expect(screen.queryByRole("button", { name: "Add pieces" })).toBeNull();
    });
  });
});
