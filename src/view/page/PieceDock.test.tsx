// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import { fireEvent, render } from "@testing-library/react";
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

/** The name of the palette the More menu shows the colors of. */
const paletteShown = (noteColors: NoteColors.NoteColors) =>
  moreMenuOf(Piece.init(piece("Waltz")), noteColors)
    .querySelector('[role="switch"] .palette-swatches')
    ?.getAttribute("aria-label");

describe("Page.PieceDock", () => {
  describe("with the More menu open", () => {
    it("shows the colors of the chosen palette", () => {
      expect(
        paletteShown({ ...NoteColors.default_, paletteId: "bright" }),
      ).toBe("Bright palette");
    });
  });

  describe("when a button is pressed with the mouse", () => {
    it("keeps the button from taking focus", () => {
      const button = moreMenuOf(Piece.init(piece("Waltz"))).querySelector(
        "button",
      );
      expect(button && fireEvent.mouseDown(button)).toBe(false);
    });
  });
});
