import { describe, expect, it } from "vitest";
import { figuresOfSummary } from "./summary-figures";

const SUMMARY = [
  "# Title",
  "## By kind",
  "### Where the experts agree",
  "Some words.",
  "| | Layer | Whole notes | Offered at the time | Not preferred: behind / set aside | Counted |",
  "|---|---|---|---|---|---|",
  "| Sonatas | Chord | 4.0 | 75.0% | 50.0% / – | yes |",
  "| **Total** | Key | 2.0 | 1.50 | 0.0% / 10.0% | no |",
  "## Single ideas",
  "| Idea | Moments | Offered at the time | Set aside, at the time / in hindsight |",
  "|---|---|---|---|",
  "| applied chord | 3 | 2 (67%) | 1 (33%) / 0 (0%) |",
].join("\n\n");

const figures = figuresOfSummary(SUMMARY);
const agreed = figures["By kind › Where the experts agree"];
const ideas = figures["Single ideas"];

describe("figuresOfSummary", () => {
  it("names a row by its leading words", () => {
    expect(Object.keys(agreed ?? {})).toEqual([
      "Sonatas · Chord",
      "Total · Key",
    ]);
  });

  it("reads a percentage as its number", () => {
    expect(agreed?.["Sonatas · Chord"]?.["Offered at the time"]).toBe(75);
  });

  it("reads a figure of a cell holding several by the heading's part", () => {
    expect(agreed?.["Total · Key"]?.["Not preferred: set aside"]).toBe(10);
  });

  it("reads a dash as no figure", () => {
    expect(
      agreed?.["Sonatas · Chord"]?.["Not preferred: set aside"],
    ).toBeNull();
  });

  it("leaves out words after the figures", () => {
    expect(agreed?.["Sonatas · Chord"]?.Counted).toBeUndefined();
  });

  it("reads a count with its share as two figures", () => {
    expect(ideas?.["applied chord"]?.["Offered at the time, share"]).toBe(67);
  });

  it("names a later part of a heading after the first part's words before its comma", () => {
    expect(ideas?.["applied chord"]?.["Set aside, in hindsight"]).toBe(0);
  });
});
