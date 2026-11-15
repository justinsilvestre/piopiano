import { describe, expect, it } from "vitest";
import type {
  Analysis,
  AnalysisNote,
} from "#state/harmonicAnalysis/analysis.ts";
import type { Sonority } from "#state/harmonicAnalysis/reduction.ts";
import { reductionXml } from "#state/harmonicAnalysis/reductionXml.ts";

const analysis = {
  title: "",
  composer: "",
  excerpt: "",
  musicXml: "",
  firstMeasureNumber: 1,
  measureLength: 1,
  beatLength: 0.25,
  length: 2,
  events: [],
  hypotheses: [],
} satisfies Analysis;

const note = (id: number, letter: string, midi: number): AnalysisNote => ({
  id,
  midi,
  spelling: { letter, alter: 0 },
  onset: 0,
  end: 1,
  eventIndex: 0,
  lineId: id,
});

/** C4 over C3 from the second half of measure 1 to the middle of measure 2. */
const acrossTheBar: readonly Sonority[] = [
  { start: 0.5, end: 1.5, bass: note(0, "C", 48), upper: [note(1, "C", 60)] },
];

const count = (text: string, part: string) => text.split(part).length - 1;

describe("reductionXml", () => {
  const xml = reductionXml(analysis, acrossTheBar);

  it("writes a measure for each measure of the passage", () => {
    expect(count(xml, "<measure ")).toBe(2);
  });

  it("ties a sonority across the bar line on both staves", () => {
    expect(count(xml, '<tie type="start"/>')).toBe(2);
  });

  it("fills the time before and after the sonority with rests", () => {
    expect(count(xml, "<rest/>")).toBe(4);
  });

  it("writes measures only through the one that holds the time given", () => {
    expect(count(reductionXml(analysis, acrossTheBar, 0.75), "<measure ")).toBe(
      1,
    );
  });

  it("writes each note's octave from its pitch", () => {
    expect(xml).toContain("<step>C</step><octave>3</octave>");
  });
});
