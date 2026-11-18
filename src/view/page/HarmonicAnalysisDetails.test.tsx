// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import { render } from "@testing-library/react";
import { Provider } from "react-redux";
import { clementiSonatina } from "#state/harmonicAnalysis/clementiSonatina.ts";
import { init } from "#state/page/harmonicAnalysis.ts";
import { HarmonicAnalysisDetails } from "#view/page/HarmonicAnalysisDetails.tsx";

const LAST = clementiSonatina.events.length - 1;

const detailsOf = (chosenId: string) => {
  const store = configureStore({ reducer: (state = null) => state });
  const model = { ...init, eventIndex: LAST, chosenId };
  return render(
    <Provider store={store}>
      <HarmonicAnalysisDetails model={model} />
    </Provider>,
  ).container;
};

describe("Page.HarmonicAnalysisDetails", () => {
  describe("for a key", () => {
    it("names the key by its relation to the home key", () => {
      expect(detailsOf("key-G").querySelector("h2")?.textContent).toBe(
        "Key G major, the dominant key",
      );
    });

    it("says how the key relates to the home key", () => {
      expect(detailsOf("key-G").textContent).toContain(
        "In C major, the home key, G major is the dominant key, the key of V.",
      );
    });
  });
});
