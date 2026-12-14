// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import { fireEvent, render } from "@testing-library/react";
import { Provider } from "react-redux";
import { piece } from "#state/library/pieceFixtures.ts";
import * as NoteColors from "#state/noteColors.ts";
import * as Piece from "#state/page/piece.ts";
import type { Attempt } from "#state/progress/attempt.ts";
import { learn } from "#state/progress/attemptFixtures.ts";
import { PieceDock } from "#view/page/PieceDock.tsx";

/** The More menu, open, for a piece and the note color settings. */
function moreMenuOf(
  model: Piece.Model,
  noteColors: NoteColors.NoteColors = NoteColors.default_,
  playOtherHand = true,
): HTMLElement {
  const store = configureStore({ reducer: (state = null) => state });
  const { container } = render(
    <Provider store={store}>
      <PieceDock
        model={{ ...model, openMenu: "MoreMenu" }}
        attempts={[]}
        noteColors={noteColors}
        playOtherHand={playOtherHand}
      />
    </Provider>,
  );
  return container;
}

/** Whether the More menu shows the other hand's switch as on. */
const otherHandShownOn = (playOtherHand: boolean) =>
  [
    ...moreMenuOf(
      Piece.init(piece("Waltz")),
      NoteColors.default_,
      playOtherHand,
    ).querySelectorAll('[role="switch"]'),
  ]
    .find((row) => row.textContent?.includes("Play the other hand"))
    ?.getAttribute("aria-checked");

/** The names of the parts of the hands button, given the attempts of the selected section. */
function handsButtonNames(attempts: readonly Attempt[]): (string | null)[] {
  const store = configureStore({ reducer: (state = null) => state });
  const { container } = render(
    <Provider store={store}>
      <PieceDock
        model={Piece.init(piece("Waltz"))}
        attempts={attempts}
        noteColors={NoteColors.default_}
        playOtherHand={false}
      />
    </Provider>,
  );
  return [...container.querySelectorAll('[aria-label="Hands"] button')].map(
    (button) => button.getAttribute("aria-label") ?? button.textContent,
  );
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

    it("shows the other hand's switch on while the app plays it", () => {
      expect(otherHandShownOn(true)).toBe("true");
    });

    it("shows the other hand's switch off once it is turned off", () => {
      expect(otherHandShownOn(false)).toBe("false");
    });
  });

  describe("when the right hand alone has earned a medal", () => {
    it("names it on the right hand's part only", () => {
      expect(
        handsButtonNames([{ ...learn("p", 0.9), hands: "RightOnly" }]),
      ).toEqual(["Left", "Both", "Right hand, Learn: 90%, Silver"]);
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
