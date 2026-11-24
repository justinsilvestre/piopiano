// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import { render } from "@testing-library/react";
import { Provider } from "react-redux";
import { engineClementiSonatina } from "#state/harmonicAnalysis/clementiSonatina/engineClementiSonatina.ts";
import {
  init,
  type Model,
} from "#state/page/harmonicAnalysis/harmonicAnalysis.ts";
import { HarmonicAnalysisView } from "#view/page/harmonicAnalysis/HarmonicAnalysisView.tsx";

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

  describe("for the analysis written by hand", () => {
    const rowsCheckbox = (model: Model) =>
      [...viewOf(model).querySelectorAll("label")]
        .find(
          (label) => label.textContent === "Show tension and next-note rows",
        )
        ?.querySelector("input");

    it("leaves the tension and next note rows off at first", () => {
      expect(rowsCheckbox(init)?.checked).toBe(false);
    });

    it("has them on once they are turned on", () => {
      expect(
        rowsCheckbox({ ...init, showsTensionAndNextRows: true })?.checked,
      ).toBe(true);
    });
  });

  describe("for the engine's analysis at the end of the music", () => {
    const atEnd: Model = {
      ...init,
      source: "Engine",
      eventIndex: engineClementiSonatina().events.length - 1,
    };

    it("says the cursor stands after the last note", () => {
      expect(
        viewOf(atEnd).querySelector(".analysis-position-count")?.textContent,
      ).toBe("After the last note");
    });

    it("says what the end of the music changes", () => {
      expect(
        viewOf(atEnd).querySelector(".analysis-changes h2")?.textContent,
      ).toBe("What the end of the music changes");
    });
  });
});
