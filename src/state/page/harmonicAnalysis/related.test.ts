import { describe, expect, it } from "vitest";
import type { Analysis, Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import {
  because,
  emerged,
  from,
  heard,
  revised,
} from "#state/harmonicAnalysis/authoring.ts";
import type { Belief } from "#state/harmonicAnalysis/belief.ts";
import {
  fewFirst,
  lastHeardFirst,
  lastRuledOutFirst,
  nearestFirst,
} from "#state/page/harmonicAnalysis/related.ts";

function belief(
  id: string,
  label: string,
  likelihood: number,
  start = 0,
): Belief {
  return {
    hypothesis: { id, layer: "Key", label, claim: "" },
    span: { start, end: undefined },
    standing: "Live",
    likelihood,
    shortfall: undefined,
    fit: undefined,
    emergedAt: 0,
  };
}

const ids = (beliefs: readonly Belief[]) =>
  beliefs.map((each) => each.hypothesis.id);

describe("fewFirst", () => {
  const many = ["a", "b", "c", "d", "e", "f", "g"].map((id) =>
    belief(id, id, 0.5),
  );

  it("shows a short list whole", () => {
    expect(fewFirst(many.slice(0, 5)).rest).toEqual([]);
  });

  it("shows the first three of a long list at first", () => {
    expect(ids(fewFirst(many).few)).toEqual(["a", "b", "c"]);
  });

  it("keeps the rest of a long list for later", () => {
    expect(ids(fewFirst(many).rest)).toEqual(["d", "e", "f", "g"]);
  });
});

describe("nearestFirst", () => {
  const rivals = [
    belief("g-early", "G major", 0.1),
    belief("a", "A minor", 0.3),
    belief("g-late", "G major", 0.6, 2),
  ];

  it("names each rival once, the likeliest first", () => {
    expect(ids(nearestFirst(rivals))).toEqual(["g-late", "a"]);
  });
});

describe("lastHeardFirst", () => {
  it("puts the readings over the music heard last first", () => {
    expect(
      ids(
        lastHeardFirst([
          belief("first", "I", 0.9, 0),
          belief("last", "V", 0.2, 3),
        ]),
      ),
    ).toEqual(["last", "first"]);
  });
});

describe("lastRuledOutFirst", () => {
  const key = (id: string): Hypothesis => ({
    id,
    layer: "Key",
    label: id,
    claim: "",
  });
  const found = because("Continuity", 0.5, "");
  const passage: Analysis = {
    title: "",
    composer: "",
    excerpt: "",
    musicXml: "",
    firstMeasureNumber: 1,
    measureLength: 1,
    beatLength: 0.25,
    length: 3,
    hypotheses: [key("early"), key("late")],
    events: [
      heard(
        0,
        "",
        emerged("early", from(1, 1), found),
        emerged("late", from(1, 1), found),
      ),
      heard(1, "", revised("Closure", "early", found)),
      heard(2, "", revised("Closure", "late", found)),
    ],
  };

  it("puts the rivals the notes ruled out last first", () => {
    expect(
      ids(
        lastRuledOutFirst(passage, 2, [
          belief("early", "early", 0),
          belief("late", "late", 0),
        ]),
      ),
    ).toEqual(["late", "early"]);
  });
});
