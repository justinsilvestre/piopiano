import { describe, expect, it } from "vitest";
import type { ExpertReading } from "#state/harmonicAnalysis/analysis.ts";
import { expertRowsOf } from "#state/page/harmonicAnalysis/expertRows.ts";

const label = (numeral: string, key: string, start: number) => ({
  numeral,
  key,
  measure: 1 + Math.floor(start),
  beat: 1,
  start,
  end: start + 1,
});

const expert: ExpertReading = {
  name: "DCML",
  labels: [
    label("I", "F major", 0),
    label("V", "F major", 1),
    label("I", "C major", 2),
  ],
};

describe("expertRowsOf", () => {
  const [chords, keys] = expertRowsOf(expert);

  it("names the chords row for the expert", () => {
    expect(chords?.name).toBe("DCML: chords");
  });

  it("gives a chord bar for each label, in the expert's own figures", () => {
    expect(chords?.bars.map((bar) => bar.label)).toEqual(["I", "V", "I"]);
  });

  it("joins the labels in one key into one key bar", () => {
    expect(keys?.bars.map((bar) => [bar.label, bar.start, bar.end])).toEqual([
      ["F major", 0, 2],
      ["C major", 2, 3],
    ]);
  });
});
