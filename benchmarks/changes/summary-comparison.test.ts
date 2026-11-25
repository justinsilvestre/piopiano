import { describe, expect, it } from "vitest";
import { comparisonTable, sectionTable } from "./summary-comparison";

const before = { Agreed: { Sonatas: { Offered: 75, Preferred: 50 } } };
const after = {
  Agreed: { Sonatas: { Offered: 80.5, Preferred: 50, Blank: 2 } },
};

describe("comparisonTable", () => {
  it("gives each figure before and after, with the change", () => {
    expect(comparisonTable(before, after, false)).toContain(
      "| Agreed | Sonatas | Offered | 75 | 80.5 | +5.5 |",
    );
  });

  it("writes a dash for a figure one run does not have", () => {
    expect(comparisonTable(before, after, false)).toContain(
      "| Agreed | Sonatas | Blank | – | 2 | – |",
    );
  });

  it("leaves out unchanged figures when asked to", () => {
    expect(comparisonTable(before, after, true)).not.toContain("Preferred");
  });
});

describe("sectionTable", () => {
  const withCopies = {
    ...before,
    "By kind › Copies": { Sonatas: { "Per moment": 0.5 } },
  };

  it("gives the figures of the section even where they did not change", () => {
    expect(sectionTable(withCopies, withCopies, "Copies")).toContain(
      "| By kind › Copies | Sonatas | Per moment | 0.5 | 0.5 | 0 |",
    );
  });

  it("leaves out the other sections", () => {
    expect(sectionTable(withCopies, withCopies, "Copies")).not.toContain(
      "Agreed",
    );
  });
});
