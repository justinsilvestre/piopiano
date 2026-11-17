// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import { render } from "@testing-library/react";
import { Provider } from "react-redux";
import { piece } from "#state/library/pieceFixtures.ts";
import * as Piece from "#state/page/piece.ts";
import { cMajor } from "#state/page/scalesExerciseFixtures.ts";
import * as Notation from "#state/scales/notation.ts";
import { PieceDock } from "#view/page/PieceDock.tsx";

const analysisLinkOf = (model: Piece.Model) => {
  const store = configureStore({ reducer: (state = null) => state });
  const { container } = render(
    <Provider store={store}>
      <PieceDock model={{ ...model, openMenu: "MoreMenu" }} />
    </Provider>,
  );
  return container.querySelector('a[href$="/analysis"]');
};

describe("Page.PieceDock", () => {
  describe("with the More menu open", () => {
    it("leads a piece from the library to its harmonic analysis", () => {
      expect(
        analysisLinkOf(Piece.init(piece("Waltz")))?.getAttribute("href"),
      ).toBe("/piece/waltz/analysis");
    });

    it("offers no harmonic analysis of a scale's score", () => {
      expect(
        analysisLinkOf(Piece.initGenerated(Notation.piece(1, cMajor))),
      ).toBeNull();
    });
  });
});
