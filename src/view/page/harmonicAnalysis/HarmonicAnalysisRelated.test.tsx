// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import { render } from "@testing-library/react";
import { Provider } from "react-redux";
import type { Belief } from "#state/harmonicAnalysis/belief.ts";
import { Related } from "#view/page/harmonicAnalysis/HarmonicAnalysisRelated.tsx";

function keyBelief(label: string): Belief {
  return {
    hypothesis: { id: label, layer: "Key", label, claim: "" },
    span: { start: 0, end: undefined },
    standing: "Live",
    likelihood: 0.5,
    shortfall: undefined,
    fit: undefined,
    emergedAt: 0,
  };
}

/** Draws a list of related readings with the given number of keys. */
function drawn(count: number): HTMLElement {
  const beliefs = Array.from({ length: count }, (_, index) =>
    keyBelief(`Key ${index}`),
  );
  const store = configureStore({ reducer: (state = null) => state });
  const { container } = render(
    <Provider store={store}>
      <Related
        title="Competes with"
        beliefs={beliefs}
        named={(hypothesis) => hypothesis}
      />
    </Provider>,
  );
  return container;
}

describe("Related", () => {
  describe("with a long list", () => {
    it("shows the first few readings at first", () => {
      expect(
        drawn(9).querySelectorAll(".analysis-related > ul > li").length,
      ).toBe(3);
    });

    it("offers to show the rest", () => {
      expect(drawn(9).querySelector("summary")?.textContent).toBe(
        "Show 6 more",
      );
    });
  });

  describe("with a short list", () => {
    it("shows every reading", () => {
      expect(
        drawn(4).querySelectorAll(".analysis-related > ul > li").length,
      ).toBe(4);
    });
  });
});
