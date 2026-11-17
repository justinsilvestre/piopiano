// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import { render } from "@testing-library/react";
import { Provider } from "react-redux";
import type { ExpertLabel } from "#state/harmonicAnalysis/analysis.ts";
import { expertRowsOf } from "#state/page/harmonicAnalysisExpertRows.ts";
import { ExpertRowView } from "#view/page/HarmonicAnalysisExpertRows.tsx";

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

describe("Page.ExpertRowView", () => {
  describe("when an expert reads a pivot chord in two keys", () => {
    it("gives each bar a key of its own", () => {
      expect(
        warningsDrawing(pivot).filter((each) => each.includes("same key")),
      ).toEqual([]);
    });
  });
});
