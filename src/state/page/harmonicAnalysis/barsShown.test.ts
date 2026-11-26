import { describe, expect, it } from "vitest";
import type { Analysis, Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import { because, emerged, heard } from "#state/harmonicAnalysis/authoring.ts";
import { type Belief, beliefIn } from "#state/harmonicAnalysis/belief.ts";
import { deceptiveProgression } from "#state/harmonicAnalysis/patterns/cadence.ts";
import {
  augmentedSixthChord,
  borrowedChord,
} from "#state/harmonicAnalysis/patterns/chromaticChord.ts";
import {
  cadentialSixFour,
  passingDominantChord,
} from "#state/harmonicAnalysis/patterns/embellishingChord.ts";
import {
  diatonicChord,
  secondaryLeadingToneChord,
} from "#state/harmonicAnalysis/patterns/numeral.ts";
import type { Pattern } from "#state/harmonicAnalysis/patterns/pattern.ts";
import {
  alongsideFilter,
  barsShownAt,
} from "#state/page/harmonicAnalysis/barsShown.ts";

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
 * A cadence in C major over C/G and then G. The six-four is C: I⁶₄, or the notes over G heard as G⁷ and so C: V⁷,
 * or, in a passage heard in A minor, a cadential six-four there too. Before it, V⁴₃ passing between I and I⁶ in G major.
 */
describe("alongsideFilter with patterns over Roman numerals", () => {
  const plain = (id: string, layer: Hypothesis["layer"]): Hypothesis => ({
    id,
    layer,
    label: id,
    claim: "",
  });
  const over = (
    id: string,
    dependsOn: readonly string[],
    pattern?: Hypothesis["pattern"],
  ): Hypothesis => ({
    id,
    layer: "Function",
    label: id,
    claim: "",
    dependsOn,
    ...(pattern === undefined ? {} : { pattern }),
  });
  const passage: Analysis = {
    ...analysis,
    length: 2,
    hypotheses: [
      plain("C major", "Key"),
      plain("G major", "Key"),
      plain("A minor", "Key"),
      plain("G", "Harmony"),
      plain("D7/F♯", "Harmony"),
      plain("G/B", "Harmony"),
      plain("C/G", "Harmony"),
      plain("G7", "Harmony"),
      plain("Am/E", "Harmony"),
      over("G: I", ["G", "G major"]),
      over("G: V⁴₃", ["D7/F♯", "G major"]),
      over("G: I⁶", ["G/B", "G major"]),
      over("C: I⁶₄", ["C/G", "C major"]),
      over("C: V⁷", ["G7", "C major"]),
      over("C: vi⁶₄", ["Am/E", "C major"]),
      over("Am: i⁶₄", ["Am/E", "A minor"]),
      over("C: Cad⁶₄", ["C: I⁶₄"], cadentialSixFour),
      over("Am: Cad⁶₄", ["Am: i⁶₄"], cadentialSixFour),
      over("G: V⁴₃ passing", ["G: I", "G: V⁴₃", "G: I⁶"], passingDominantChord),
      over("C: I⁶₄–V⁷ deceptive", ["C: I⁶₄", "C: V⁷"], deceptiveProgression),
    ],
    events: [
      heard(
        0,
        "",
        ...[
          ["C major", 0, undefined],
          ["G major", 0, 1],
          ["A minor", 1, undefined],
          ["G", 0, 0.25],
          ["G: I", 0, 0.25],
          ["D7/F♯", 0.25, 0.5],
          ["G: V⁴₃", 0.25, 0.5],
          ["G: V⁴₃ passing", 0.25, 0.5],
          ["G/B", 0.5, 1],
          ["G: I⁶", 0.5, 1],
          ["C/G", 1, 1.5],
          ["G7", 1, undefined],
          ["Am/E", 1, 1.5],
          ["C: I⁶₄", 1, 1.5],
          ["C: V⁷", 1, undefined],
          ["C: vi⁶₄", 1, 1.5],
          ["Am: i⁶₄", 1, 1.5],
          ["C: Cad⁶₄", 1, 1.5],
          ["Am: Cad⁶₄", 1, 1.5],
          ["C: I⁶₄–V⁷ deceptive", 1, undefined],
        ].map(([id, start, end]) =>
          emerged(
            id as string,
            { start: start as number, end: end as number | undefined },
            because("Continuity", 0.5, ""),
          ),
        ),
      ),
    ],
  };
  const isAlongside = (id: string, memberIds: readonly string[]) =>
    alongsideFilter(
      passage,
      0,
      new Set(memberIds),
      undefined,
    )(beliefIn(passage, id, 0) as Belief);

  it("shows a cadential six-four over the six-four the interpretation takes", () => {
    expect(isAlongside("C: Cad⁶₄", ["C major", "C/G", "C: I⁶₄"])).toBe(true);
  });

  it("shows a cadential six-four in the key the interpretation takes there, though it hears another chord", () => {
    expect(isAlongside("C: Cad⁶₄", ["C major", "G7", "C: V⁷"])).toBe(true);
  });

  it("shows a cadential six-four over the chord the interpretation takes, though it hears the chord in another key", () => {
    expect(isAlongside("Am: Cad⁶₄", ["C major", "Am/E", "C: vi⁶₄"])).toBe(true);
  });

  it("leaves out a cadential six-four in another key over a chord the interpretation does not take", () => {
    expect(isAlongside("Am: Cad⁶₄", ["C major", "G7", "C: V⁷"])).toBe(false);
  });

  it("leaves out a cadential six-four in a key the interpretation takes only elsewhere", () => {
    expect(
      isAlongside("C: Cad⁶₄", ["C major", "G major", "Am/E", "Am: i⁶₄"]),
    ).toBe(false);
  });

  it("shows a passing dominant chord over the chord the interpretation takes", () => {
    expect(isAlongside("G: V⁴₃ passing", ["G major", "D7/F♯", "G: V⁴₃"])).toBe(
      true,
    );
  });

  it("leaves out a passing dominant chord where the interpretation takes only the tonic before it", () => {
    expect(isAlongside("G: V⁴₃ passing", ["G major", "G", "G: I"])).toBe(false);
  });

  it("leaves out a succession of numerals in the key the interpretation takes there", () => {
    expect(isAlongside("C: I⁶₄–V⁷ deceptive", ["C major", "G7", "C: V⁷"])).toBe(
      false,
    );
  });
});

/**
 * IV and then iii⁶ in G major. Behind the chord of IV, the same notes are also offered as ii⁶, which rests on IV's chord and sounds with it,
 * with a numeral in G major and one in D major. The chord of iii⁶ rests on IV's chord too, but only follows it.
 */
describe("alongsideFilter with numerals of chords offered behind", () => {
  const plain = (
    id: string,
    layer: Hypothesis["layer"],
    dependsOn: readonly string[] = [],
  ): Hypothesis => ({ id, layer, label: id, claim: "", dependsOn });
  const passage: Analysis = {
    ...analysis,
    length: 2,
    hypotheses: [
      plain("G major", "Key"),
      plain("D major", "Key"),
      plain("C", "Harmony"),
      plain("Am/C", "Harmony", ["C"]),
      plain("Em/B", "Harmony", ["C"]),
      plain("G: IV", "Function", ["C", "G major"]),
      plain("G: ii⁶", "Function", ["Am/C", "G major"]),
      plain("D: v⁶", "Function", ["Am/C", "D major"]),
      plain("G: iii⁶", "Function", ["Em/B", "G major"]),
    ],
    events: [
      heard(
        0,
        "",
        ...[
          ["G major", 0, undefined],
          ["D major", 0, undefined],
          ["C", 0.5, 1],
          ["G: IV", 0.5, 1],
          ["Am/C", 0.5, 0.75],
          ["G: ii⁶", 0.5, 0.75],
          ["D: v⁶", 0.5, 0.75],
          ["Em/B", 1, 1.5],
          ["G: iii⁶", 1, 1.5],
        ].map(([id, start, end]) =>
          emerged(
            id as string,
            { start: start as number, end: end as number | undefined },
            because("Continuity", 0.5, ""),
          ),
        ),
      ),
    ],
  };
  const taken = new Set(["G major", "C", "Am/C", "Em/B", "G: IV"]);
  const isAlongside = (id: string) =>
    alongsideFilter(
      passage,
      0,
      taken,
      undefined,
    )(beliefIn(passage, id, 0) as Belief);

  it("shows the numeral of a chord offered behind the chord of a numeral the interpretation takes, in that numeral's key", () => {
    expect(isAlongside("G: ii⁶")).toBe(true);
  });

  it("leaves out the numeral of a chord offered behind in another key", () => {
    expect(isAlongside("D: v⁶")).toBe(false);
  });

  it("leaves out the numeral of a chord that only follows the chord it rests on", () => {
    expect(isAlongside("G: iii⁶")).toBe(false);
  });
});

/**
 * Am/C read as ii⁶ in G major, a tonicization within C major, with F/C offered behind it. F/C is borrowed from the parallel minor in G major
 * and a diatonic IV⁶₄ in C major, and C, also offered behind, is a diatonic IV in G major and I in C major.
 */
describe("alongsideFilter with a chord offered behind that is borrowed in its leader's key", () => {
  const numeral = (
    id: string,
    dependsOn: readonly string[],
    pattern: Pattern,
  ): Hypothesis => ({
    id,
    layer: "Function",
    label: id,
    claim: "",
    dependsOn,
    pattern,
  });
  const passage: Analysis = {
    ...analysis,
    hypotheses: [
      { id: "G major", layer: "Key", label: "G major", claim: "" },
      { id: "C major", layer: "Key", label: "C major", claim: "" },
      { id: "Am/C", layer: "Harmony", label: "Am/C", claim: "" },
      {
        id: "F/C",
        layer: "Harmony",
        label: "F/C",
        claim: "",
        dependsOn: ["Am/C"],
      },
      { id: "C", layer: "Harmony", label: "C", claim: "", dependsOn: ["Am/C"] },
      numeral("G: ii⁶", ["Am/C", "G major"], diatonicChord),
      numeral("G: ♭VII⁶₄", ["F/C", "G major"], borrowedChord),
      numeral("C: IV⁶₄", ["F/C", "C major"], diatonicChord),
      numeral("G: IV", ["C", "G major"], diatonicChord),
      numeral("C: I", ["C", "C major"], diatonicChord),
    ],
    events: [
      heard(
        0,
        "",
        ...[
          ["G major", 0, undefined],
          ["C major", 0, undefined],
          ["Am/C", 0, 0.5],
          ["F/C", 0, 0.5],
          ["C", 0, 0.5],
          ["G: ii⁶", 0, 0.5],
          ["G: ♭VII⁶₄", 0, 0.5],
          ["C: IV⁶₄", 0, 0.5],
          ["G: IV", 0, 0.5],
          ["C: I", 0, 0.5],
        ].map(([id, start, end]) =>
          emerged(
            id as string,
            { start: start as number, end: end as number | undefined },
            because("Continuity", 0.5, ""),
          ),
        ),
      ),
    ],
  };
  const isAlongside = (
    id: string,
    taken = new Set(["C major", "G major", "Am/C", "G: ii⁶"]),
  ) =>
    alongsideFilter(
      passage,
      0,
      taken,
      undefined,
    )(beliefIn(passage, id, 0) as Belief);

  it("shows its numeral in the key where it is diatonic", () => {
    expect(isAlongside("C: IV⁶₄")).toBe(true);
  });

  it("leaves out its borrowed numeral in the leader's key", () => {
    expect(isAlongside("G: ♭VII⁶₄")).toBe(false);
  });

  it("keeps the numeral of a chord diatonic in the leader's key in that key", () => {
    expect(isAlongside("C: I")).toBe(false);
  });

  it("keeps its borrowed numeral where the key it is diatonic in is not heard there", () => {
    expect(
      isAlongside("G: ♭VII⁶₄", new Set(["G major", "Am/C", "G: ii⁶"])),
    ).toBe(true);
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

/** Two rival phrases over the same measures, one far less likely than the other. */
describe("barsShownAt with a phrase far less likely than its rival", () => {
  const phrase = (id: string, rivals: readonly string[] = []): Hypothesis => ({
    id,
    layer: "Phrase",
    label: id,
    claim: "",
    rivals,
  });
  const whole = { start: 0, end: 1 };
  const passage: Analysis = {
    ...analysis,
    hypotheses: [phrase("likely"), phrase("unlikely", ["likely"])],
    events: [
      heard(
        0,
        "",
        emerged("likely", whole, because("Continuity", 0.6, "")),
        emerged("unlikely", whole, because("Continuity", 0.1, "")),
      ),
    ],
  };
  const idsShown = (chosenId?: string) =>
    barsShownAt(passage, 0, undefined, chosenId).map(
      (each) => each.belief.hypothesis.id,
    );

  it("leaves out the far less likely phrase", () => {
    expect(idsShown()).toEqual(["likely"]);
  });

  it("shows the far less likely phrase once it is chosen", () => {
    expect(idsShown("unlikely")).toContain("unlikely");
  });
});

/** G, then D or Bm, with each pair of chords heard as a pair; the pair with Bm is far less likely than the one with D. */
describe("barsShownAt with a pair of chords far less likely than its rival", () => {
  const chord = (id: string): Hypothesis => ({
    id,
    layer: "Harmony",
    label: id,
    claim: "",
    noteIds: [],
  });
  const pair = (id: string, rivals: readonly string[] = []): Hypothesis => ({
    id,
    layer: "Harmony",
    label: id,
    claim: "",
    dependsOn: id.split("–"),
    rivals,
  });
  const passage: Analysis = {
    ...analysis,
    hypotheses: [
      chord("G"),
      chord("D"),
      chord("Bm"),
      pair("G–D"),
      pair("G–Bm", ["G–D"]),
      {
        id: "D7 behind",
        layer: "Harmony",
        label: "D7",
        claim: "",
        noteIds: [],
        dependsOn: ["G", "D"],
        offeredBehind: "G",
        rivals: ["G"],
      },
    ],
    events: [
      heard(
        0,
        "",
        ...(
          [
            ["G", 0, 0.5, 0.6],
            ["D", 0.5, 1, 0.6],
            ["Bm", 0.5, 1, 0.05],
            ["G–D", 0, 1, 0.6],
            ["G–Bm", 0, 1, 0.05],
            ["D7 behind", 0, 0.5, 0.05],
          ] as const
        ).map(([id, start, end, likelihood]) =>
          emerged(id, { start, end }, because("Continuity", likelihood, "")),
        ),
      ),
    ],
  };
  const idsShown = (chosenId?: string) =>
    barsShownAt(passage, 0, undefined, chosenId).map(
      (each) => each.belief.hypothesis.id,
    );

  it("leaves out the far less likely pair", () => {
    expect(idsShown()).not.toContain("G–Bm");
  });

  it("shows the far less likely pair once it is chosen", () => {
    expect(idsShown("G–Bm")).toContain("G–Bm");
  });

  it("shows a far less likely chord", () => {
    expect(idsShown()).toContain("Bm");
  });

  it("shows a far less likely chord that rests on more than one chord, as one offered behind several readings of its leader", () => {
    expect(idsShown()).toContain("D7 behind");
  });
});

/**
 * C♭ read as ♭II in B♭ major, with the Italian sixth on C♭ offered behind it, as at K282/2 m. 54. The numerals read the sixth only in keys not heard there,
 * each named as It⁺⁶ in E♭ minor, the key whose sixth degree is its bass; a borrowed numeral of the same chord stands in G♭ major.
 */
describe("alongsideFilter with an augmented sixth chord offered behind, with no numeral in its leader's key", () => {
  const numeral = (
    id: string,
    dependsOn: readonly string[],
    pattern: Pattern,
  ): Hypothesis => ({
    id,
    layer: "Function",
    label: id.replace(/ in .*/, ""),
    claim: "",
    dependsOn,
    pattern,
  });
  const passage: Analysis = {
    ...analysis,
    hypotheses: [
      { id: "B♭ major", layer: "Key", label: "B♭ major", claim: "" },
      { id: "C minor", layer: "Key", label: "C minor", claim: "" },
      { id: "E♭ minor", layer: "Key", label: "E♭ minor", claim: "" },
      { id: "G♭ major", layer: "Key", label: "G♭ major", claim: "" },
      { id: "C♭", layer: "Harmony", label: "C♭", claim: "" },
      {
        id: "C♭It⁺⁶",
        layer: "Harmony",
        label: "C♭It⁺⁶",
        claim: "",
        dependsOn: ["C♭"],
        offeredBehind: "C♭",
      },
      numeral("B♭: ♭II", ["C♭", "B♭ major"], borrowedChord),
      numeral(
        "E♭m: It⁺⁶ in C minor",
        ["C♭It⁺⁶", "C minor"],
        augmentedSixthChord,
      ),
      numeral(
        "E♭m: It⁺⁶ in E♭ minor",
        ["C♭It⁺⁶", "E♭ minor"],
        augmentedSixthChord,
      ),
      numeral("G♭: ♭VI in G♭ major", ["C♭It⁺⁶", "G♭ major"], borrowedChord),
    ],
    events: [
      heard(
        0,
        "",
        ...(
          [
            ["B♭ major", 0.6],
            ["C minor", 0.4],
            ["E♭ minor", 0.4],
            ["G♭ major", 0.4],
            ["C♭", 0.6],
            ["C♭It⁺⁶", 0.3],
            ["B♭: ♭II", 0.6],
            ["E♭m: It⁺⁶ in C minor", 0.2],
            ["E♭m: It⁺⁶ in E♭ minor", 0.3],
            ["G♭: ♭VI in G♭ major", 0.3],
          ] as const
        ).map(([id, weight]) =>
          emerged(
            id,
            { start: 0, end: 0.5 },
            because("Continuity", weight, ""),
          ),
        ),
      ),
    ],
  };
  const isAlongside = (id: string) =>
    alongsideFilter(
      passage,
      0,
      new Set(["B♭ major", "C♭", "B♭: ♭II"]),
      undefined,
    )(beliefIn(passage, id, 0) as Belief);

  it("shows its likeliest numeral as an augmented sixth chord", () => {
    expect(isAlongside("E♭m: It⁺⁶ in E♭ minor")).toBe(true);
  });

  it("leaves out its other numerals as an augmented sixth chord", () => {
    expect(isAlongside("E♭m: It⁺⁶ in C minor")).toBe(false);
  });

  it("leaves out its numerals of other kinds", () => {
    expect(isAlongside("G♭: ♭VI in G♭ major")).toBe(false);
  });
});

/**
 * G read as I in G major, a tonicization within C minor, with F minor offered behind it, as at K457/3 m. 180.
 * F minor has no numeral in G major; it is iv in C minor, which the way of hearing followed also takes there, and v in B♭ major, which it does not.
 */
describe("alongsideFilter with a chord offered behind that has no numeral in its leader's key", () => {
  const numeral = (id: string, dependsOn: readonly string[]): Hypothesis => ({
    id,
    layer: "Function",
    label: id,
    claim: "",
    dependsOn,
    pattern: diatonicChord,
  });
  const passage: Analysis = {
    ...analysis,
    hypotheses: [
      { id: "G major", layer: "Key", label: "G major", claim: "" },
      { id: "C minor", layer: "Key", label: "C minor", claim: "" },
      { id: "B♭ major", layer: "Key", label: "B♭ major", claim: "" },
      { id: "G", layer: "Harmony", label: "G", claim: "" },
      {
        id: "Fm",
        layer: "Harmony",
        label: "Fm",
        claim: "",
        dependsOn: ["G"],
        offeredBehind: "G",
      },
      numeral("G: I", ["G", "G major"]),
      numeral("Cm: iv", ["Fm", "C minor"]),
      numeral("B♭: v", ["Fm", "B♭ major"]),
    ],
    events: [
      heard(
        0,
        "",
        ...[
          "G major",
          "C minor",
          "B♭ major",
          "G",
          "Fm",
          "G: I",
          "Cm: iv",
          "B♭: v",
        ].map((id) =>
          emerged(id, { start: 0, end: 0.5 }, because("Continuity", 0.5, "")),
        ),
      ),
    ],
  };
  const isAlongside = (id: string) =>
    alongsideFilter(
      passage,
      0,
      new Set(["G major", "C minor", "G", "G: I"]),
      undefined,
    )(beliefIn(passage, id, 0) as Belief);

  it("shows its numeral in another key the way of hearing takes over it", () => {
    expect(isAlongside("Cm: iv")).toBe(true);
  });

  it("leaves out its numeral in a key not taken there", () => {
    expect(isAlongside("B♭: v")).toBe(false);
  });
});

/**
 * E°/G heard where the way of hearing takes no numeral of it, with C♯°7/G offered behind it, as at K283/2 m. 15 beat 4 in hindsight.
 * C♯°7 is a diatonic vii°⁷ in D minor in its two inversions there, vii°⁷/V in G major, and borrowed in D major; G major and D minor are both heard over it.
 */
describe("alongsideFilter with a chord offered behind a chord whose numeral the way of hearing does not take", () => {
  const numeral = (
    id: string,
    dependsOn: readonly string[],
    pattern: Pattern,
  ): Hypothesis => ({
    id,
    layer: "Function",
    label: id,
    claim: "",
    dependsOn,
    pattern,
  });
  const passage: Analysis = {
    ...analysis,
    hypotheses: [
      { id: "G major", layer: "Key", label: "G major", claim: "" },
      { id: "D minor", layer: "Key", label: "D minor", claim: "" },
      { id: "D major", layer: "Key", label: "D major", claim: "" },
      { id: "E°/G", layer: "Harmony", label: "E°/G", claim: "" },
      {
        id: "C♯°7/G",
        layer: "Harmony",
        label: "C♯°7/G",
        claim: "",
        dependsOn: ["E°/G"],
        offeredBehind: "E°/G",
      },
      numeral("Dm: ii°⁶", ["E°/G", "D minor"], diatonicChord),
      numeral("Dm: vii°⁴₃", ["C♯°7/G", "D minor"], diatonicChord),
      numeral("Dm: vii°⁷", ["C♯°7/G", "D minor"], diatonicChord),
      numeral("G: vii°⁴₃/V", ["C♯°7/G", "G major"], secondaryLeadingToneChord),
      numeral("D: vii°⁴₃", ["C♯°7/G", "D major"], borrowedChord),
    ],
    events: [
      heard(
        0,
        "",
        ...(
          [
            ["G major", 0, 1],
            ["D minor", 0, 1],
            ["D major", 0, 1],
            ["E°/G", 0, 0.5],
            ["C♯°7/G", 0, 0.75],
            ["Dm: ii°⁶", 0, 0.5],
            ["Dm: vii°⁴₃", 0, 0.5],
            ["Dm: vii°⁷", 0.5, 0.75],
            ["G: vii°⁴₃/V", 0, 0.5],
            ["D: vii°⁴₃", 0, 0.5],
          ] as const
        ).map(([id, start, end]) =>
          emerged(id, { start, end }, because("Continuity", 0.5, "")),
        ),
      ),
    ],
  };
  const isAlongside = (id: string) =>
    alongsideFilter(
      passage,
      0,
      new Set(["G major", "D minor", "E°/G"]),
      undefined,
    )(beliefIn(passage, id, 0) as Belief);

  it("shows its diatonic numeral in a key the way of hearing takes over it", () => {
    expect(isAlongside("Dm: vii°⁴₃")).toBe(true);
  });

  it("shows its diatonic numeral in that key over another inversion", () => {
    expect(isAlongside("Dm: vii°⁷")).toBe(true);
  });

  it("leaves out its numerals of other kinds in keys taken there", () => {
    expect(isAlongside("G: vii°⁴₃/V")).toBe(false);
  });

  it("leaves out its numeral in a key not taken there", () => {
    expect(isAlongside("D: vii°⁴₃")).toBe(false);
  });

  it("shows its numeral of another kind in a key taken there where it has no diatonic one in such a key", () => {
    expect(
      alongsideFilter(
        passage,
        0,
        new Set(["G major", "E°/G"]),
        undefined,
      )(beliefIn(passage, "G: vii°⁴₃/V", 0) as Belief),
    ).toBe(true);
  });

  it("leaves out its diatonic numeral where the way of hearing takes another numeral of it", () => {
    expect(
      alongsideFilter(
        passage,
        0,
        new Set(["G major", "D minor", "E°/G", "C♯°7/G", "G: vii°⁴₃/V"]),
        undefined,
      )(beliefIn(passage, "Dm: vii°⁴₃", 0) as Belief),
    ).toBe(false);
  });
});

/**
 * The Italian sixth on A♭ heard where the way of hearing followed is in G major, as at K457/3 m. 180 in hindsight. The numerals read it only in C minor,
 * where it leads to the dominant, G, and in E♭ major as a borrowed chord.
 */
describe("alongsideFilter with an augmented sixth chord heard, with no numeral taken", () => {
  const numeral = (
    id: string,
    dependsOn: readonly string[],
    pattern: Pattern,
  ): Hypothesis => ({
    id,
    layer: "Function",
    label: id,
    claim: "",
    dependsOn,
    pattern,
  });
  const passage: Analysis = {
    ...analysis,
    hypotheses: [
      { id: "G major", layer: "Key", label: "G major", claim: "" },
      { id: "C minor", layer: "Key", label: "C minor", claim: "" },
      { id: "E♭ major", layer: "Key", label: "E♭ major", claim: "" },
      { id: "A♭It⁺⁶", layer: "Harmony", label: "A♭It⁺⁶", claim: "" },
      numeral("Cm: It⁺⁶", ["A♭It⁺⁶", "C minor"], augmentedSixthChord),
      numeral("E♭: IV⁺⁶", ["A♭It⁺⁶", "E♭ major"], borrowedChord),
    ],
    events: [
      heard(
        0,
        "",
        ...(
          [
            ["G major", 0.6],
            ["C minor", 0.4],
            ["E♭ major", 0.3],
            ["A♭It⁺⁶", 0.6],
            ["Cm: It⁺⁶", 0.5],
            ["E♭: IV⁺⁶", 0.3],
          ] as const
        ).map(([id, weight]) =>
          emerged(
            id,
            { start: 0, end: 0.5 },
            because("Continuity", weight, ""),
          ),
        ),
      ),
    ],
  };
  const isAlongside = (id: string) =>
    alongsideFilter(
      passage,
      0,
      new Set(["G major", "A♭It⁺⁶"]),
      undefined,
    )(beliefIn(passage, id, 0) as Belief);

  it("shows its numeral as an augmented sixth chord", () => {
    expect(isAlongside("Cm: It⁺⁶")).toBe(true);
  });

  it("leaves out its numerals of other kinds", () => {
    expect(isAlongside("E♭: IV⁺⁶")).toBe(false);
  });
});
