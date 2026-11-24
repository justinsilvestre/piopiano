// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import { render } from "@testing-library/react";
import { Provider } from "react-redux";
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import { clementiSonatina } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatina.ts";
import { chords } from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import { engineAnalysisOf } from "#state/harmonicAnalysis/engineAnalysisForTest.ts";
import {
  init,
  type Model,
} from "#state/page/harmonicAnalysis/harmonicAnalysis.ts";
import { keysByPlace } from "#state/page/harmonicAnalysis/keysForTest.ts";
import { changeOfModeSources } from "#state/page/harmonicAnalysis/modeChanges.ts";
import { HarmonicAnalysisDetails } from "#view/page/harmonicAnalysis/HarmonicAnalysisDetails.tsx";

const LAST = clementiSonatina.events.length - 1;

const detailsOf = (
  chosenId: string,
  model: Model = { ...init, eventIndex: LAST },
) => {
  const store = configureStore({ reducer: (state = null) => state });
  return render(
    <Provider store={store}>
      <HarmonicAnalysisDetails model={{ ...model, chosenId }} />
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

  describe("for a key that changes only the mode of the key before it", () => {
    const minorAfterMajor: Analysis = {
      ...keysByPlace,
      hypotheses: (keysByPlace.hypotheses ?? []).map((hypothesis) =>
        hypothesis.id === "aside"
          ? { ...hypothesis, label: "G minor", claim: "" }
          : hypothesis,
      ),
    };
    const section = () =>
      [
        ...detailsOf(
          "aside",
          passageModelOf(minorAfterMajor, 2),
        ).querySelectorAll(".analysis-related"),
      ].find(
        (each) =>
          each.querySelector("h3")?.textContent === "How it relates to G major",
      );

    it("says that only the mode changes", () => {
      expect(section()?.textContent).toContain(
        "G minor has the same tonic as G major, the note G, so moving from G major to G minor changes only the mode, from major to minor.",
      );
    });

    it("cites the textbooks that call it a change of mode", () => {
      expect(section()?.querySelector("cite")?.textContent).toBe(
        changeOfModeSources,
      );
    });
  });

  describe("for a tonic held across a neighbor chord", () => {
    const held = () =>
      detailsOf("held:chord:0-1:C:2", passageModelOf(neighbored, 3));
    const listUnder = (title: string) =>
      [...held().querySelectorAll(".analysis-related")]
        .find((each) => each.querySelector("h3")?.textContent === title)
        ?.querySelectorAll("strong");

    it("names it on the numerals row as held throughout", () => {
      expect(held().querySelector("h2")?.textContent).toBe(
        "Numerals C: I throughout",
      );
    });

    it("lists the chords it takes in", () => {
      expect(
        [...(listUnder("Takes in") ?? [])].map((each) => each.textContent),
      ).toEqual(["C", "F/C", "C"]);
    });
  });
});

/** C, then F over C, then C again, a neighbor chord between two hearings of the tonic, then G over B. */
const neighbored = engineAnalysisOf(
  chords(
    ["C3", "E4", "G4", "C5"],
    ["C3", "F4", "A4", "C5"],
    ["C3", "E4", "G4", "C5"],
    ["B2", "D4", "G4", "D5"],
  ),
);

function passageModelOf(analysis: Analysis, eventIndex: number): Model {
  return {
    ...init,
    eventIndex,
    source: "Passage",
    prepared: {
      kind: "Ready",
      opened: {
        kind: "Passage",
        place: { name: "test", measure: undefined, beat: undefined },
      },
      analysis,
      seconds: 0,
    },
  };
}
