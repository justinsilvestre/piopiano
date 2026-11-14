import { describe, expect, it } from "vitest";
import {
  generalRules,
  patternOf,
  patterns,
} from "#state/harmonicAnalysis/patterns/catalog.ts";

const ids = (items: readonly { id: string }[]) => items.map((item) => item.id);
const duplicates = (values: readonly string[]) =>
  values.filter((value, index) => values.indexOf(value) !== index);

describe("the pattern catalog", () => {
  it("gives each pattern its own id", () => {
    expect(duplicates(ids(patterns))).toEqual([]);
  });

  it("presupposes only patterns in the catalog", () => {
    const missing = patterns.flatMap((pattern) =>
      pattern.presupposes.filter((id) => patternOf(id) === undefined),
    );
    expect(missing).toEqual([]);
  });

  it("cites a page for every pattern", () => {
    expect(patterns.filter((pattern) => pattern.citation.page < 1)).toEqual([]);
  });
});

describe("the general rules", () => {
  it("give each rule its own id", () => {
    expect(duplicates(ids(generalRules))).toEqual([]);
  });

  it("are about patterns in the catalog", () => {
    const missing = generalRules.flatMap((rule) =>
      rule.patternIds.filter((id) => patternOf(id) === undefined),
    );
    expect(missing).toEqual([]);
  });
});
