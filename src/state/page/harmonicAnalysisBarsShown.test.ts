import { describe, expect, it } from "vitest";
import type { Analysis, Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import { because, emerged, heard } from "#state/harmonicAnalysis/authoring.ts";
import type { Belief } from "#state/harmonicAnalysis/belief.ts";
import {
  alongsideFilter,
  barsShownAt,
} from "#state/page/harmonicAnalysisBarsShown.ts";

const hypotheses: readonly Hypothesis[] = [
  { id: "bass-C", layer: "Voice", label: "C3", claim: "C3 is the bass." },
  { id: "bass-G", layer: "Voice", label: "G4", claim: "G4 is the bass." },
  {
    id: "chord-C",
    layer: "Harmony",
    label: "C",
    claim: "A C-major triad.",
    dependsOn: ["bass-C"],
  },
  {
    id: "chord-C/G",
    layer: "Harmony",
    label: "C/G",
    claim: "A C-major triad over G.",
    dependsOn: ["bass-G"],
  },
  { id: "key-C", layer: "Key", label: "C major", claim: "In C major." },
  {
    id: "numeral-I",
    layer: "Function",
    label: "C: I",
    claim: "The tonic.",
    dependsOn: ["chord-C", "key-C"],
  },
  {
    id: "numeral-V",
    layer: "Function",
    label: "F: V",
    claim: "The dominant.",
    dependsOn: ["chord-C", "key-C"],
  },
];

const analysis = {
  title: "",
  composer: "",
  excerpt: "",
  musicXml: "",
  firstMeasureNumber: 1,
  measureLength: 1,
  beatLength: 0.25,
  length: 1,
  events: [],
  hypotheses,
} satisfies Analysis;

const beliefOf = (id: string): Belief => ({
  hypothesis: hypotheses.find((each) => each.id === id) as Hypothesis,
  span: { start: 0, end: undefined },
  standing: "Live",
  likelihood: 1,
  shortfall: undefined,
  fit: undefined,
  emergedAt: 0,
});

describe("alongsideFilter", () => {
  const isAlongside = alongsideFilter(
    analysis,
    0,
    new Set(["bass-C", "chord-C", "chord-C/G", "key-C", "numeral-I"]),
    "bass-G",
  );

  it("shows a chord over a reading of the bass the interpretation takes", () => {
    expect(isAlongside(beliefOf("chord-C"))).toBe(true);
  });

  it("leaves out a chord over a reading of the bass the interpretation does not take", () => {
    expect(isAlongside(beliefOf("chord-C/G"))).toBe(false);
  });

  it("shows a Roman numeral the interpretation takes", () => {
    expect(isAlongside(beliefOf("numeral-I"))).toBe(true);
  });

  it("leaves out a Roman numeral the interpretation does not take, though it takes its key and chord elsewhere", () => {
    expect(isAlongside(beliefOf("numeral-V"))).toBe(false);
  });

  it("shows the chosen hypothesis whatever the interpretation takes", () => {
    expect(isAlongside(beliefOf("bass-G"))).toBe(true);
  });
});

/** A phrase with a more exact name for it over the same measures, a part of it, and a second reading with the phrase's own name. */
describe("barsShownAt", () => {
  const whole = { start: 0, end: 1 };
  const reading = (
    id: string,
    label: string,
    dependsOn: readonly string[] = [],
  ): Hypothesis => ({ id, layer: "Phrase", label, claim: "", dependsOn });
  const proposed = (id: string, weight: number, span = whole) =>
    emerged(id, span, because("Continuity", weight, ""));
  const passage: Analysis = {
    ...analysis,
    hypotheses: [
      reading("phrase", "Phrase"),
      reading("sentence", "Sentence", ["phrase"]),
      reading("opening", "Basic idea", ["phrase"]),
      reading("twin", "Phrase"),
    ],
    events: [
      heard(
        0,
        "",
        proposed("phrase", 0.6),
        proposed("sentence", 0.6),
        proposed("opening", 0.6, { start: 0, end: 0.5 }),
        proposed("twin", 0.3),
      ),
    ],
  };
  const shown = (chosenId?: string) =>
    barsShownAt(passage, 0, undefined, chosenId);
  const idsShown = (chosenId?: string) =>
    shown(chosenId).map((each) => each.belief.hypothesis.id);

  it("lets a reading that names another more exactly over the same stretch stand in for it", () => {
    expect(idsShown()).toEqual(["sentence", "opening"]);
  });

  it("gives one bar to readings with the same name over the same stretch", () => {
    expect(idsShown()).not.toContain("twin");
  });

  it("always shows the chosen reading", () => {
    expect(idsShown("phrase")).toContain("phrase");
  });

  it("places a reading that stands in for one that stands on its own as that one would be", () => {
    expect(shown()[0]?.isDerived).toBe(false);
  });

  it("says that a part of another reading of its lane rests on it", () => {
    expect(shown()[1]?.isDerived).toBe(true);
  });
});
