import { describe, expect, it } from "vitest";
import { fraction, parseTable, phraseStarts } from "./phrase-starts";

const measures = parseTable(
  "mc\tact_dur\n1\t1/4\n2\t3/4\n3\t3/4\n4\t3/4\n5\t3/4\n",
);

function harmonies(rows: [number, string, string][]) {
  return rows.map(([mc, onset, phraseend]) => ({
    mc: String(mc),
    mc_onset: onset,
    phraseend,
  }));
}

describe("phraseStarts", () => {
  it("lists the positions of measures where a phrase begins", () => {
    expect(phraseStarts(measures, harmonies([[3, "0", "{"]]))).toEqual([2]);
  });

  it("counts a phrase beginning late in a measure from the next measure", () => {
    expect(phraseStarts(measures, harmonies([[3, "1/2", "}{"]]))).toEqual([3]);
  });

  it("leaves out a phrase beginning in the first measure", () => {
    expect(phraseStarts(measures, harmonies([[1, "0", "{"]]))).toEqual([]);
  });

  it("ignores annotations that end a phrase without starting one", () => {
    expect(phraseStarts(measures, harmonies([[4, "0", "}"]]))).toEqual([]);
  });
});

describe("fraction", () => {
  it("reads a fraction", () => {
    expect(fraction("3/8")).toBe(0.375);
  });
});
