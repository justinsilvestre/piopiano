import { describe, expect, it } from "vitest";
import type { Analysis, Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import { because, emerged, heard } from "#state/harmonicAnalysis/authoring.ts";
import { type Belief, beliefIn } from "#state/harmonicAnalysis/belief.ts";
import { numeralsOfRivalChords } from "#state/page/harmonicAnalysis/rivalNumerals.ts";

/** B°⁷ heard in C minor, with G⁷/B its rival over the same notes, as at K457/3 m. 3 in hindsight. */
const hypotheses: readonly Hypothesis[] = [
  { id: "C minor", layer: "Key", label: "C minor", claim: "" },
  { id: "E♭ major", layer: "Key", label: "E♭ major", claim: "" },
  { id: "B°7", layer: "Harmony", label: "B°7", claim: "", noteIds: [1] },
  { id: "G7/B", layer: "Harmony", label: "G7/B", claim: "", noteIds: [1] },
  {
    id: "G/B",
    layer: "Harmony",
    label: "G/B",
    claim: "",
    noteIds: [1],
    dependsOn: ["B°7"],
    offeredBehind: "B°7",
  },
  ...[
    ["Cm: vii°⁷", "B°7", "C minor"],
    ["Cm: V⁶₅", "G7/B", "C minor"],
    ["E♭: V⁶₅/vi", "G7/B", "E♭ major"],
    ["Cm: V⁶", "G/B", "C minor"],
  ].map(
    ([id = "", chord = "", key = ""]): Hypothesis => ({
      id,
      layer: "Function",
      label: id,
      claim: "",
      dependsOn: [chord, key],
    }),
  ),
];

const analysis: Analysis = {
  title: "",
  composer: "",
  excerpt: "",
  musicXml: "",
  firstMeasureNumber: 1,
  measureLength: 1,
  beatLength: 0.25,
  length: 1,
  hypotheses,
  events: [
    heard(
      0,
      "",
      ...hypotheses.map(({ id }) =>
        emerged(id, { start: 0, end: 1 }, because("Continuity", 0.5, "")),
      ),
    ),
  ],
};

const shownOf = (ids: readonly string[]) =>
  ids.map((id) => ({
    belief: beliefIn(analysis, id, 0) as Belief,
    isDerived: false,
  }));

const added = (shown: readonly string[]) =>
  numeralsOfRivalChords(
    analysis,
    0,
    new Set(["C minor", "B°7", "Cm: vii°⁷"]),
    shownOf(shown),
  ).map(({ belief }) => belief.hypothesis.id);

describe("numeralsOfRivalChords", () => {
  it("shows a rival chord's numeral in the key the way of hearing takes over it", () => {
    expect(added(["B°7", "G7/B", "Cm: vii°⁷"])).toEqual(["Cm: V⁶₅"]);
  });

  it("shows nothing more for a rival chord whose numeral is already shown", () => {
    expect(added(["B°7", "G7/B", "Cm: vii°⁷", "Cm: V⁶₅"])).toEqual([]);
  });

  it("leaves the numerals of a chord offered behind to the rules for such chords", () => {
    expect(added(["B°7", "G/B", "Cm: vii°⁷"])).toEqual([]);
  });
});
