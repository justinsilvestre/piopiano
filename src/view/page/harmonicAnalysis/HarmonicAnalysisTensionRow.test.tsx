// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import { render } from "@testing-library/react";
import { Provider } from "react-redux";
import { engineClementiSonatina } from "#state/harmonicAnalysis/clementiSonatina/engineClementiSonatina.ts";
import { init } from "#state/page/harmonicAnalysis/harmonicAnalysis.ts";
import type { Stretch } from "#state/page/harmonicAnalysis/stretch.ts";
import { TensionRow } from "#view/page/harmonicAnalysis/HarmonicAnalysisTensionRow.tsx";
import { positionsOf } from "#view/page/harmonicAnalysis/positions.ts";

const analysis = engineClementiSonatina();
const positions = positionsOf(analysis, {
  lefts: analysis.events.map((_, index) => index * 30),
  width: analysis.events.length * 30,
});

function renderedAt(eventIndex: number, stretch?: Stretch) {
  const store = configureStore({ reducer: (state = null) => state });
  return render(
    <Provider store={store}>
      <TensionRow
        model={{ ...init, source: "Engine", eventIndex }}
        positions={positions}
        stretch={stretch}
      />
    </Provider>,
  ).container;
}

describe("Page.TensionRow", () => {
  it("draws a column for each note up to the cursor", () => {
    expect(
      renderedAt(10).querySelectorAll(".analysis-tension-column"),
    ).toHaveLength(11);
  });

  it("draws only the columns of the notes in the stretch drawn", () => {
    const onsets = analysis.events.map((event) => event.onset);
    const stretch = { start: onsets[3] ?? 0, end: onsets[6] ?? 0 };
    expect(
      renderedAt(10, stretch).querySelectorAll(".analysis-tension-column"),
    ).toHaveLength(3);
  });

  it("says each column's bands in words", () => {
    expect(
      renderedAt(18)
        .querySelectorAll(".analysis-tension-column")[18]
        ?.getAttribute("aria-label"),
    ).toBe(
      "Tension at measure 4, beat 1: key from home 0, chord from tonic 5, how the notes sit in the chord 1",
    );
  });

  it("names the three bands in its legend", () => {
    expect(
      renderedAt(0).querySelector(".analysis-tension-legend")?.textContent,
    ).toBe("Key from homeChord from tonicHow the notes sit in the chord");
  });
});
