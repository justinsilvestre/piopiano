import { describe, expect, it } from "vitest";
import { candidateStamp } from "./candidate-cache.ts";
import { hashCode } from "./extraction-bundle.ts";
import { extractionStamp } from "./extraction-cache.ts";

describe("extractionStamp", () => {
  it("changes when the score changes", () => {
    expect(extractionStamp("score-a", "code", "PianoOnly")).not.toBe(
      extractionStamp("score-b", "code", "PianoOnly"),
    );
  });

  it("changes when the extraction code changes", () => {
    expect(extractionStamp("score", "code-a", "PianoOnly")).not.toBe(
      extractionStamp("score", "code-b", "PianoOnly"),
    );
  });

  it("changes when other parts are read as the piano's", () => {
    expect(extractionStamp("score", "code", "PianoOnly")).not.toBe(
      extractionStamp("score", "code", "EveryPart"),
    );
  });
});

describe("candidateStamp", () => {
  it("stays the same for the same extraction and version", () => {
    expect(candidateStamp('{"steps":[]}', 3)).toBe(
      candidateStamp('{"steps":[]}', 3),
    );
  });

  it("changes when what was extracted changes", () => {
    expect(candidateStamp('{"steps":[]}', 3)).not.toBe(
      candidateStamp('{"steps":[1]}', 3),
    );
  });

  it("changes when the analyser's version changes", () => {
    expect(candidateStamp('{"steps":[]}', 3)).not.toBe(
      candidateStamp('{"steps":[]}', 4),
    );
  });
});

describe("hashCode", () => {
  it("does not depend on the order the files are given in", () => {
    const a = { name: "a.js", text: "one" };
    const b = { name: "b.js", text: "two" };
    expect(hashCode([a, b])).toBe(hashCode([b, a]));
  });

  it("changes when the code changes", () => {
    expect(hashCode([{ name: "a.js", text: "one" }])).not.toBe(
      hashCode([{ name: "a.js", text: "two" }]),
    );
  });

  it("ignores where the bundled modules were installed", () => {
    const at = (where: string) => [
      { name: "a.js", text: `// ${where}fflate/esm/browser.js\ncode` },
    ];
    expect(hashCode(at("node_modules/"))).toBe(
      hashCode(at("../../../node_modules/")),
    );
  });
});
