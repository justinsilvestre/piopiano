// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import { render } from "@testing-library/react";
import { Provider } from "react-redux";
import { engineClementiSonatina } from "#state/harmonicAnalysis/clementiSonatina/engineClementiSonatina.ts";
import { expectedRow } from "#state/page/harmonicAnalysis/expected.ts";
import { ExpectedRow } from "#view/page/harmonicAnalysis/HarmonicAnalysisExpectedRow.tsx";
import { positionsOf } from "#view/page/harmonicAnalysis/positions.ts";

const analysis = engineClementiSonatina();
const positions = positionsOf(analysis, {
  lefts: analysis.events.map((_, index) => index * 30),
  width: analysis.events.length * 30,
});

/** The row at the downbeat of measure 5, where the dominant of measure 4 has gone on to C. */
function renderedAt(eventIndex: number) {
  const store = configureStore({ reducer: (state = null) => state });
  return render(
    <Provider store={store}>
      <ExpectedRow
        row={expectedRow(
          analysis,
          eventIndex,
          undefined,
          analysis.events.length - 1,
        )}
        positions={positions}
        inspected={undefined}
      />
    </Provider>,
  ).container;
}

describe("Page.ExpectedRow", () => {
  it("marks a bar the music met", () => {
    expect(
      renderedAt(15).querySelector('[aria-label="Expected B to C: met"]')
        ?.classList,
    ).toContain("outcome-met");
  });

  it("names the row so that it can be explained", () => {
    expect(
      renderedAt(26).querySelector(".analysis-lane-name")?.textContent,
    ).toBe("Next note");
  });
});
