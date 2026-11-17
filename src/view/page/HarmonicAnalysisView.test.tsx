// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import { render } from "@testing-library/react";
import { Provider } from "react-redux";
import { init, type Model } from "#state/page/harmonicAnalysis.ts";
import { HarmonicAnalysisView } from "#view/page/HarmonicAnalysisView.tsx";

const piece = { id: "minuet", title: "Minuet in G", composer: "Petzold" };

const viewOf = (model: Model) => {
  const store = configureStore({ reducer: (state = null) => state });
  return render(
    <Provider store={store}>
      <HarmonicAnalysisView model={model} />
    </Provider>,
  ).container;
};

describe("Page.HarmonicAnalysisView", () => {
  describe("for a piece the app could not analyse", () => {
    const failed: Model = {
      ...init,
      source: "Passage",
      prepared: {
        kind: "Failed",
        opened: { kind: "Piece", piece },
        reason: "Maximum call stack size exceeded",
      },
    };

    it("says so plainly", () => {
      expect(viewOf(failed).textContent).toContain(
        "Sorry, the app couldn’t work out the harmonies of this piece.",
      );
    });

    it("leads back to the piece", () => {
      expect(
        viewOf(failed).querySelector(
          'a.button:not(.analysis-back)[href="/piece/minuet"]',
        )?.textContent,
      ).toBe("Back to the piece");
    });
  });
});
