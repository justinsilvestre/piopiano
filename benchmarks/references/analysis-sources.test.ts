import { describe, expect, it } from "vitest";
import {
  dependenceOf,
  measureLineSimilarity,
  sourceOf,
} from "./analysis-sources";

const analysis = (file: string, analyst: string, body = "m1 C: I\nm2 V") => {
  const text = `Analyst: ${analyst}\n${body}`;
  return { source: sourceOf(file, text), text };
};

describe("sourceOf", () => {
  it("names the TAVERN encoder", () => {
    expect(
      sourceOf(
        "analysis_B.txt",
        'Analyst: Devaney et al. 2015 "TAVERN" project, "Encoder b".',
      ).origin,
    ).toBe("TAVERN encoder b");
  });

  it("names an analysis made from BPS as derived from it", () => {
    expect(
      sourceOf(
        "analysis.txt",
        "Analyst: Mark Gotham after Tsung-Ping Chen and Li Su, BPS dataset",
      ).derivedFrom,
    ).toBe("BPS");
  });
});

describe("dependenceOf", () => {
  it("finds two analyses from one origin dependent", () => {
    expect(
      dependenceOf(
        analysis("analysis.txt", "DCML members"),
        analysis("analysis_DCML.txt", "DCML members", "m1 C: vi"),
      ),
    ).toMatch(/both from DCML/);
  });

  it("finds a copy dependent whatever its header says", () => {
    expect(
      dependenceOf(
        analysis("analysis.txt", ""),
        analysis("analysis_DT.txt", ""),
      ),
    ).toMatch(/copies/);
  });

  it("finds analyses of different origins and content independent", () => {
    expect(
      dependenceOf(
        analysis("analysis.txt", "DCML members"),
        analysis("analysis_DT.txt", "Dmitri Tymoczko", "m1 C: I\nm2 V7"),
      ),
    ).toBeUndefined();
  });
});

describe("measureLineSimilarity", () => {
  it("ignores spacing and variant lines", () => {
    expect(measureLineSimilarity("m1  I\nm1var1 V", "m1 I")).toBe(1);
  });
});
