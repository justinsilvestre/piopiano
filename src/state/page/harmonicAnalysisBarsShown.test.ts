import { describe, expect, it } from "vitest";
import type { Analysis, Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import { because, emerged, heard } from "#state/harmonicAnalysis/authoring.ts";
import { type Belief, beliefIn } from "#state/harmonicAnalysis/belief.ts";
import { deceptiveProgression } from "#state/harmonicAnalysis/patterns/cadence.ts";
import {
  cadentialSixFour,
  passingDominantChord,
} from "#state/harmonicAnalysis/patterns/embellishingChord.ts";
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

/**
 * A cadence in C major: I⁶₄, then V. The cadential six-four over them, and the same six-four read in G major as IV⁶₄.
 * Before the cadence, V⁴₃ passing between I and I⁶ in G major, its tonic before it in C major too.
 */
describe("alongsideFilter with patterns over Roman numerals", () => {
  const numeral = (id: string, key: string): Hypothesis => ({
    id,
    layer: "Function",
    label: id,
    claim: "",
    dependsOn: [key],
  });
  const over = (
    id: string,
    pattern: Hypothesis["pattern"],
    dependsOn: readonly string[],
  ): Hypothesis => ({
    id,
    layer: "Function",
    label: id,
    claim: "",
    pattern,
    dependsOn,
  });
  const proposed = (id: string, start: number, end?: number) =>
    emerged(id, { start, end }, because("Continuity", 0.5, ""));
  const passage: Analysis = {
    ...analysis,
    length: 2,
    hypotheses: [
      { id: "key-C", layer: "Key", label: "C major", claim: "" },
      { id: "key-G", layer: "Key", label: "G major", claim: "" },
      numeral("C: I", "key-C"),
      numeral("G: I", "key-G"),
      numeral("G: V⁴₃", "key-G"),
      numeral("G: I⁶", "key-G"),
      numeral("C: I⁶₄", "key-C"),
      numeral("G: IV⁶₄", "key-G"),
      numeral("C: V", "key-C"),
      over("C: Cad⁶₄", cadentialSixFour, ["C: I⁶₄", "C: V"]),
      over("G: Cad⁶₄", cadentialSixFour, ["G: IV⁶₄"]),
      over("G: V⁴₃ passing", passingDominantChord, ["G: I", "G: V⁴₃", "G: I⁶"]),
      over("C: I⁶₄–V deceptive", deceptiveProgression, ["C: I⁶₄", "G: I"]),
    ],
    events: [
      heard(
        0,
        "",
        proposed("key-C", 0),
        proposed("key-G", 0),
        proposed("C: I", 0, 0.25),
        proposed("G: I", 0, 0.25),
        proposed("G: V⁴₃", 0.25, 0.5),
        proposed("G: I⁶", 0.5, 1),
        proposed("C: I⁶₄", 1, 1.5),
        proposed("G: IV⁶₄", 1, 1.5),
        proposed("C: V", 1.5),
        proposed("C: Cad⁶₄", 1),
        proposed("G: Cad⁶₄", 1, 1.5),
        proposed("G: V⁴₃ passing", 0.25, 0.5),
        proposed("C: I⁶₄–V deceptive", 1),
      ),
    ],
  };
  const isAlongside = (id: string, memberIds: readonly string[]) =>
    alongsideFilter(
      passage,
      0,
      new Set(["key-C", ...memberIds]),
      undefined,
    )(beliefIn(passage, id, 0) as Belief);

  it("shows a cadential six-four over the six-four the interpretation takes", () => {
    expect(isAlongside("C: Cad⁶₄", ["C: I⁶₄", "C: V"])).toBe(true);
  });

  it("leaves out a cadential six-four over a six-four the interpretation reads in another key", () => {
    expect(isAlongside("G: Cad⁶₄", ["C: I⁶₄", "C: V"])).toBe(false);
  });

  it("shows a passing dominant chord over the chord the interpretation takes", () => {
    expect(isAlongside("G: V⁴₃ passing", ["G: I", "G: V⁴₃"])).toBe(true);
  });

  it("leaves out a passing dominant chord where the interpretation takes only the tonic before it", () => {
    expect(isAlongside("G: V⁴₃ passing", ["G: I", "C: I"])).toBe(false);
  });

  it("leaves out a succession whose first numeral the interpretation takes", () => {
    expect(isAlongside("C: I⁶₄–V deceptive", ["C: I⁶₄", "C: V"])).toBe(false);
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
