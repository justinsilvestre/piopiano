// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import { render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import type { ExpertLabel } from "#state/harmonicAnalysis/analysis.ts";
import { expertRowsOf } from "#state/page/harmonicAnalysis/expertRows.ts";
import { ExpertRowView } from "#view/page/harmonicAnalysis/HarmonicAnalysisExpertRows.tsx";

/** A pivot chord as an expert writes it: read in the old key, then again in the new key from the same place. */
const pivot: readonly ExpertLabel[] = [
  label("V", "F major", 2.875, 2.875),
  label("I", "C major", 2.875, 3.375),
];

function label(
  numeral: string,
  key: string,
  start: number,
  end: number,
): ExpertLabel {
  return { numeral, key, measure: 4, beat: 2, start, end };
}

const positions = { leftAt: (time: number) => time * 100, width: 400 };

/** The warnings React gave while drawing the expert's chords row. */
function warningsDrawing(labels: readonly ExpertLabel[]): readonly string[] {
  const warnings: string[] = [];
  const spy = vi
    .spyOn(console, "error")
    .mockImplementation((...parts: unknown[]) => {
      warnings.push(parts.map(String).join(" "));
    });
  const [chords] = expertRowsOf({ name: "DT", labels });
  const store = configureStore({ reducer: (state = null) => state });
  if (chords !== undefined)
    render(
      <Provider store={store}>
        <ExpertRowView
          positions={positions}
          row={chords}
          inspected={undefined}
        />
      </Provider>,
    );
  spy.mockRestore();
  return warnings;
}

/** Draws the expert's chords row. */
function drawn(labels: readonly ExpertLabel[]): void {
  const [chords] = expertRowsOf({ name: "DCML", labels });
  const store = configureStore({ reducer: (state = null) => state });
  if (chords !== undefined)
    render(
      <Provider store={store}>
        <ExpertRowView
          positions={positions}
          row={chords}
          inspected={undefined}
        />
      </Provider>,
    );
}

describe("Page.ExpertRowView", () => {
  describe("when an expert's label begins partway through a beat", () => {
    it("names the beat with its fraction", () => {
      drawn([
        { ...label("V7/vi", "G major", 0, 0.1), beat: 2.6666666666666665 },
      ]);
      expect(
        screen
          .getByRole("button", { pressed: false })
          .getAttribute("aria-label"),
      ).toBe("DCML: chords: V7/vi, from measure 4, beat 2⅔");
    });
  });

  describe("when an expert's label has notes left out or added", () => {
    it("says the whole label in words when pointed at", () => {
      drawn([label("V[no3][add4]", "F major", 0, 0.1)]);
      expect(screen.getByRole("button", { pressed: false }).title).toBe(
        "DCML: chords: V[no3][add4], that is, V without its third, with a fourth above its root",
      );
    });
  });

  describe("when an expert reads a pivot chord in two keys", () => {
    it("gives each bar a key of its own", () => {
      expect(
        warningsDrawing(pivot).filter((each) => each.includes("same key")),
      ).toEqual([]);
    });
  });
});
