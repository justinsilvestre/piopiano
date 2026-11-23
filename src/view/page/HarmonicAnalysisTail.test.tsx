// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import { fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import type { AnyAction } from "redux";
import { actions } from "#state/app/appAction.ts";
import { engineClementiSonatina } from "#state/harmonicAnalysis/engineClementiSonatina.ts";
import { lanes } from "#state/page/harmonicAnalysisTimeline.ts";
import { TailButton } from "#view/page/HarmonicAnalysisTail.tsx";

const analysis = engineClementiSonatina();

/** The tail of the half-diminished seventh heard from beat 3 of measure 6, as drawn at the next note. */
const tail = lanes(analysis, 36, undefined, new Map())
  .flatMap((lane) => lane.bars)
  .find((bar) => bar.tail !== undefined);

/** Draws the tail with one beat 25 pixels wide, and gives the actions it dispatches. */
function drawn(): readonly AnyAction[] {
  const dispatched: AnyAction[] = [];
  const store = configureStore({
    reducer: (state: null = null, action: AnyAction) => {
      dispatched.push(action);
      return state;
    },
  });
  const positions = { leftAt: (time: number) => time * 100, width: 800 };
  if (tail !== undefined)
    render(
      <Provider store={store}>
        <TailButton positions={positions} bar={tail} row={1} isLinked={false} />
      </Provider>,
    );
  return dispatched;
}

describe("TailButton", () => {
  it("says which chord may begin there when pointed at", () => {
    drawn();
    expect(screen.getByRole("button").title).toBe(
      "F♯ø7 may already begin here, on beat 3 of measure 6. Less likely.",
    );
  });

  it("sets its words just before it where it is too narrow for them", () => {
    drawn();
    expect(screen.getByText("may begin here").className).toBe(
      "analysis-tail-words-before",
    );
  });

  it("tells the page when it is pointed at", () => {
    const dispatched = drawn();
    fireEvent.pointerEnter(screen.getByRole("button"));
    expect(dispatched.at(-1)).toEqual(
      actions.harmonicAnalysisReadingPointed(tail?.belief.hypothesis.id),
    );
  });
});
