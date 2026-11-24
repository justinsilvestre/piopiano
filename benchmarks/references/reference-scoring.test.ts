import { describe, expect, it } from "vitest";
import { keyShares, precision, recall } from "./reference-scoring";

describe("precision", () => {
  it("is the share of suggested starts on a phrase start", () => {
    expect(
      precision([{ starts: [4, 8, 9, 12], phraseStarts: [4, 8] }], 0),
    ).toBe(0.5);
  });

  it("counts a start within the tolerance of a phrase start", () => {
    expect(precision([{ starts: [5, 12], phraseStarts: [4, 8] }], 1)).toBe(0.5);
  });

  it("pools the starts of every piece", () => {
    expect(
      precision(
        [
          { starts: [4], phraseStarts: [4] },
          { starts: [2, 6, 10], phraseStarts: [8] },
        ],
        0,
      ),
    ).toBe(0.25);
  });

  it("is 0 when nothing is suggested", () => {
    expect(precision([{ starts: [], phraseStarts: [4] }], 0)).toBe(0);
  });
});

describe("recall", () => {
  it("is the share of phrase starts that a suggestion starts on", () => {
    expect(recall([{ starts: [4], phraseStarts: [4, 8, 12, 16] }], 0)).toBe(
      0.25,
    );
  });

  it("counts a phrase start within the tolerance of a suggested start", () => {
    expect(recall([{ starts: [7], phraseStarts: [4, 8] }], 1)).toBe(0.5);
  });
});

describe("keyShares", () => {
  const results = [
    { expected: "C major", found: "C major" },
    { expected: "C minor", found: "C minor" },
    { expected: "E major", found: "A major" },
    { expected: "D minor", found: null },
  ];

  it("gives the share of pieces whose key is found", () => {
    expect(keyShares(results).right).toBe(0.5);
  });

  it("gives the share of pieces shown a wrong key", () => {
    expect(keyShares(results).wrong).toBe(0.25);
  });

  it("gives the share of pieces shown no key", () => {
    expect(keyShares(results).none).toBe(0.25);
  });
});
