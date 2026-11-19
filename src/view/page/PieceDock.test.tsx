// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import { render } from "@testing-library/react";
import { Provider } from "react-redux";
import { piece } from "#state/library/pieceFixtures.ts";
import * as NoteColors from "#state/noteColors.ts";
import * as Piece from "#state/page/piece.ts";
import { PieceDock } from "#view/page/PieceDock.tsx";

/** The More menu, open, for a piece and the note color settings. */
function moreMenuOf(
  model: Piece.Model,
  noteColors: NoteColors.NoteColors = NoteColors.default_,
): HTMLElement {
  const store = configureStore({ reducer: (state = null) => state });
  const { container } = render(
    <Provider store={store}>
      <PieceDock
        model={{ ...model, openMenu: "MoreMenu" }}
        noteColors={noteColors}
      />
    </Provider>,
  );
  return container;
}

/** The names of the palettes the More menu offers. */
const palettesOffered = (noteColors: NoteColors.NoteColors) =>
  [
    ...moreMenuOf(Piece.init(piece("Waltz")), noteColors).querySelectorAll(
      ".menu-palette .menu-row-label",
    ),
  ].map((label) => label.textContent);

describe("Page.PieceDock", () => {
  describe("with the More menu open", () => {
    it("offers no palettes while note colors are off", () => {
      expect(palettesOffered(NoteColors.default_)).toEqual([]);
    });

    it("offers every palette while note colors are on", () => {
      expect(
        palettesOffered({ ...NoteColors.default_, enabled: true }),
      ).toEqual(["Spectrum", "Tonic triad", "Bright"]);
    });
  });
});
