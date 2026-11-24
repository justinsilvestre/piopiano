// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import { fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import type { AnyAction } from "redux";
import { actions } from "#state/app/appAction.ts";
import type { PlacedMark } from "#state/page/harmonicAnalysis/markPlaces.ts";
import { MarkButton } from "#view/page/harmonicAnalysis/HarmonicAnalysisMark.tsx";

const mark: PlacedMark = {
  id: "from-beat-3",
  time: 0.5,
  drawnAt: 0.5,
  likelihood: 0.8,
  standing: "Live",
  rank: "Close",
  sentence:
    "This group may begin here instead, at measure 9, beat 3. Nearly as likely.",
  sentenceEarlier:
    "This group may begin earlier instead, at measure 9, beat 3. Nearly as likely.",
  emphasis: "Plain",
};

/** Draws the mark with a whole note 100 pixels wide, and gives the actions it dispatches. */
function drawn(): readonly AnyAction[] {
  const dispatched: AnyAction[] = [];
  const store = configureStore({
    reducer: (state: null = null, action: AnyAction) => {
      dispatched.push(action);
      return state;
    },
  });
  const positions = { leftAt: (time: number) => time * 100, width: 800 };
  render(
    <Provider store={store}>
      <MarkButton
        positions={positions}
        layer="Group"
        mark={mark}
        row={0}
        isLinked={false}
      />
    </Provider>,
  );
  return dispatched;
}

describe("MarkButton", () => {
  it("says where the group may begin instead when pointed at", () => {
    drawn();
    expect(screen.getByRole("button").title).toBe(mark.sentence);
  });

  it("stands where that beginning is", () => {
    drawn();
    expect(screen.getByRole("button").style.left).toBe("50px");
  });

  it("is drawn heavier for a beginning nearly as likely", () => {
    drawn();
    expect(screen.getByRole("button").classList.contains("strong")).toBe(true);
  });

  it("tells the page when it is pointed at", () => {
    const dispatched = drawn();
    fireEvent.pointerEnter(screen.getByRole("button"));
    expect(dispatched.at(-1)).toEqual(
      actions.harmonicAnalysisReadingPointed("from-beat-3"),
    );
  });

  it("chooses the reading from that beginning", () => {
    const dispatched = drawn();
    fireEvent.click(screen.getByRole("button"));
    expect(dispatched.at(-1)).toEqual(
      actions.harmonicAnalysisHypothesisChosen("from-beat-3"),
    );
  });
});
