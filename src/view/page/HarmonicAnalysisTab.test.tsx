// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import { fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import type { AnyAction } from "redux";
import { actions } from "#state/app/appAction.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import { engineClementiSonatina } from "#state/harmonicAnalysis/engineClementiSonatina.ts";
import { readingNamed } from "#state/page/harmonicAnalysisKeyNames.ts";
import { lanes } from "#state/page/harmonicAnalysisTimeline.ts";
import { TabButton } from "#view/page/HarmonicAnalysisTab.tsx";

const analysis = engineClementiSonatina();

/** The tab of the dominant tonicized by way of the half-diminished seventh of measure 6, as drawn once the dominant has arrived. */
const tab = lanes(analysis, 38, undefined, new Map())
  .flatMap((lane) => lane.bars)
  .find(
    (bar) =>
      bar.belief.hypothesis.id === "tonicization:numeral:chord:35-37:F♯ø7:C",
  );

/** Draws the tab with a beat 25 pixels wide, and gives the actions it dispatches. */
function drawn(): readonly AnyAction[] {
  const dispatched: AnyAction[] = [];
  const store = configureStore({
    reducer: (state: null = null, action: AnyAction) => {
      dispatched.push(action);
      return state;
    },
  });
  const positions = { leftAt: (time: number) => time * 100, width: 800 };
  const named = (hypothesis: Hypothesis) =>
    readingNamed(analysis, hypothesis, undefined);
  if (tab !== undefined)
    render(
      <Provider store={store}>
        <TabButton
          positions={positions}
          bar={tab}
          row={1}
          isLinked={false}
          named={named}
        />
      </Provider>,
    );
  return dispatched;
}

describe("TabButton", () => {
  it("says that the music stays in its key while the chord is tonicized", () => {
    drawn();
    expect(screen.getByRole("button").getAttribute("aria-label")).toBe(
      "Key: tonicization of V (G major). Still in C major. A tonicization of V: for a moment the music treats G major, its V, as a tonic, by way of viiø⁷/V, without leaving the key. Most likely.",
    );
  });

  it("is drawn in the tint of its key's bar", () => {
    drawn();
    expect(
      screen.getByRole("button").style.getPropertyValue("--likelihood"),
    ).toBe(String(tab?.tab?.keyLikelihood));
  });

  it("tells the page when it is pointed at", () => {
    const dispatched = drawn();
    fireEvent.pointerEnter(screen.getByRole("button"));
    expect(dispatched.at(-1)).toEqual(
      actions.harmonicAnalysisReadingPointed(tab?.belief.hypothesis.id),
    );
  });
});
