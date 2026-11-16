import { describe, expect, it } from "vitest";
import type { Analysis, Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import type { Belief } from "#state/harmonicAnalysis/belief.ts";
import { alongsideFilter } from "#state/page/harmonicAnalysisLanePlacement.ts";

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
    new Set(["bass-C", "chord-C", "chord-C/G"]),
    undefined,
  );

  it("shows a chord over a reading of the bass the interpretation takes", () => {
    expect(isAlongside(beliefOf("chord-C"))).toBe(true);
  });

  it("leaves out a chord over a reading of the bass the interpretation does not take", () => {
    expect(isAlongside(beliefOf("chord-C/G"))).toBe(false);
  });
});
