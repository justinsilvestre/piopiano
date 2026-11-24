// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { Provider } from "react-redux";
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import type { Belief } from "#state/harmonicAnalysis/belief.ts";
import type { OpenChordGroup } from "#state/page/harmonicAnalysis/openChordGroup.ts";
import type { Bar, GroupShown } from "#state/page/harmonicAnalysis/timeline.ts";
import {
  ChordGroupBar,
  ChordGroupList,
} from "#view/page/harmonicAnalysis/HarmonicAnalysisChordGroup.tsx";
import { positionsOf } from "#view/page/harmonicAnalysis/positions.ts";

const analysis = {
  title: "",
  composer: "",
  excerpt: "",
  musicXml: "",
  firstMeasureNumber: 1,
  measureLength: 1,
  beatLength: 0.25,
  length: 1,
  events: [0, 0.25, 0.5, 0.75].map((onset) => ({
    onset,
    heard: "",
    revisions: [],
  })),
  hypotheses: [],
} satisfies Analysis;

const positions = positionsOf(analysis, {
  lefts: [0, 100, 200, 300],
  width: 400,
});

function belief(label: string, standing: Belief["standing"]): Belief {
  return {
    hypothesis: { id: label, layer: "Harmony", label, claim: "" },
    span: { start: 0, end: 1 },
    standing,
    likelihood: 0.5,
    shortfall: undefined,
    fit: undefined,
    emergedAt: 0,
  };
}

const group: GroupShown = {
  id: "Gmaj7",
  readings: [
    { label: "Gmaj7", difference: "Gmaj7 held through D and G" },
    { label: "Em7/B", difference: "With an E added, from beat 2 of m. 1" },
    { label: "Bm/D", difference: "Without the G, from beat 3 of m. 1" },
    { label: "G", difference: "The same chord, until beat 2 of m. 1" },
  ].map(({ label, difference }, index) => ({
    belief: belief(label, index === 2 ? "SetAside" : "Live"),
    difference,
    isSetAside: index === 2,
  })),
};

const bar: Bar = {
  belief: group.readings[0]?.belief as Belief,
  start: 0,
  end: 1,
  row: 1,
  roomEnd: 1,
  leads: false,
  rank: "Behind",
  pieces: undefined,
  change: undefined,
  emphasis: "Plain",
  group,
  dropped: undefined,
};

const opened: OpenChordGroup = {
  readingIds: ["Gmaj7", "Em7/B", "Bm/D", "G"],
  showsAll: false,
};

function rendered(element: ReactNode) {
  const store = configureStore({ reducer: (state = null) => state });
  return render(<Provider store={store}>{element}</Provider>).container;
}

function listOf(open: OpenChordGroup | undefined) {
  return rendered(
    <ChordGroupList
      positions={positions}
      bars={[bar]}
      open={open}
      chosenId={undefined}
    />,
  );
}

describe("Page.ChordGroupBar", () => {
  it("says first in full how many other readings of the notes it holds", () => {
    expect(
      rendered(
        <ChordGroupBar
          positions={positions}
          bar={bar}
          group={group}
          row={1}
          open={undefined}
        />,
      ).querySelector(".analysis-label-form")?.textContent,
    ).toBe("4 other readings of these notes");
  });
});

describe("Page.ChordGroupList", () => {
  it("lists nothing while its group is closed", () => {
    expect(listOf(undefined).querySelectorAll("li")).toHaveLength(0);
  });

  it("lists the first three readings of the open group", () => {
    expect(listOf(opened).querySelectorAll("li")).toHaveLength(3);
  });

  it("gives each reading with how it differs from the chords heard", () => {
    expect(listOf(opened).querySelector("li")?.textContent).toBe(
      "Gmaj7Gmaj7 held through D and G",
    );
  });

  it("strikes through a reading set aside", () => {
    expect(
      listOf(opened).querySelector(".analysis-group-reading.set-aside")
        ?.textContent,
    ).toBe("Bm/D");
  });

  it("offers to show all the readings", () => {
    expect(
      listOf(opened).querySelector(".analysis-group-show-all")?.textContent,
    ).toBe("Show all");
  });

  it("lists every reading once asked to", () => {
    expect(
      listOf({ ...opened, showsAll: true }).querySelectorAll("li"),
    ).toHaveLength(4);
  });
});
