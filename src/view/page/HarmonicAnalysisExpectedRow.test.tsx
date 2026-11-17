// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import { render } from "@testing-library/react";
import { Provider } from "react-redux";
import { engineClementiSonatina } from "#state/harmonicAnalysis/engineClementiSonatina.ts";
import { expectedRow } from "#state/page/harmonicAnalysisExpected.ts";
import { allRowsOf } from "#state/page/harmonicAnalysisRowsForTest.ts";
import { ExpectedRow } from "#view/page/HarmonicAnalysisExpectedRow.tsx";

const analysis = engineClementiSonatina();
const placement = {
  lefts: analysis.events.map((_, index) => index * 30),
  width: analysis.events.length * 30,
};

/** The row at the downbeat of measure 5, where the dominant of measure 4 has gone on to C. */
function renderedAt(eventIndex: number) {
  const store = configureStore({ reducer: (state = null) => state });
  return render(
    <Provider store={store}>
      <ExpectedRow
        analysis={analysis}
        row={expectedRow(
          analysis,
          eventIndex,
          undefined,
          analysis.events.length - 1,
        )}
        placement={placement}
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
