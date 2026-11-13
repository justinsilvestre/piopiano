// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import { render } from "@testing-library/react";
import { Provider } from "react-redux";
import * as Piece from "#state/page/piece.ts";
import { cMajor, sessionWith } from "#state/page/scalesExerciseFixtures.ts";
import * as Route from "#state/route.ts";
import * as Item from "#state/scales/item.ts";
import * as Notation from "#state/scales/notation.ts";
import * as InstrumentBadge from "#state/ui/instrumentBadge.ts";
import { PieceHeader } from "#view/page/PieceHeader.tsx";

describe("Page.PieceHeader", () => {
  describe("for a scale's score", () => {
    it("links to playing the scale from memory", () => {
      const store = configureStore({ reducer: (state = null) => state });
      const href = Route.toPath({
        kind: "ScalesExerciseRoute",
        value: { kind: "Practice", value: Item.id(cMajor) },
      });
      const { container } = render(
        <Provider store={store}>
          <PieceHeader
            session={sessionWith(undefined)}
            badge={InstrumentBadge.closed}
            model={Piece.initGenerated(Notation.piece(1, cMajor))}
          />
        </Provider>,
      );
      expect(
        container.querySelector(`[href="${href}"]`)?.textContent,
      ).toContain("Play from memory");
    });
  });
});
