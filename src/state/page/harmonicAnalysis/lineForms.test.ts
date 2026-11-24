import { describe, expect, it } from "vitest";
import type { Analysis, Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import { because, emerged, heard } from "#state/harmonicAnalysis/authoring.ts";
import {
  halfCadence,
  perfectAuthenticCadence,
  phrase,
} from "#state/harmonicAnalysis/patterns/cadence.ts";
import type { Pattern } from "#state/harmonicAnalysis/patterns/pattern.ts";
import {
  doublePeriod,
  phrasePairNotPeriod,
} from "#state/harmonicAnalysis/patterns/period.ts";
import { lanes } from "#state/page/harmonicAnalysis/timeline.ts";

const reading = (
  layer: "Cadence" | "Phrase",
  pattern: Pattern,
  [id = "", ...dependsOn]: readonly string[],
): Hypothesis => ({
  id,
  layer,
  label: pattern.name,
  claim: "",
  pattern,
  dependsOn,
  dependence: "All",
});

const proposed = (id: string, start: number, end: number) =>
  emerged(id, { start, end }, because("Continuity", 0.9, ""));

/**
 * Kostka, Payne & Almén's double period (p. 158) over four measures, one phrase each:
 * the first pair ends with a half cadence and so is not a period by itself, the second pair ends with the stronger perfect authentic cadence,
 * and the two pairs and the double period they make are equally likely.
 */
const doublePeriodAnalysis = {
  title: "",
  composer: "",
  excerpt: "",
  musicXml: "",
  firstMeasureNumber: 1,
  measureLength: 1,
  beatLength: 0.25,
  length: 4,
  hypotheses: [
    reading("Cadence", halfCadence, ["hc-1"]),
    reading("Cadence", halfCadence, ["hc-2"]),
    reading("Cadence", halfCadence, ["hc-3"]),
    reading("Cadence", perfectAuthenticCadence, ["pac"]),
    reading("Phrase", phrase, ["phrase-1", "hc-1"]),
    reading("Phrase", phrase, ["phrase-2", "hc-2"]),
    reading("Phrase", phrase, ["phrase-3", "hc-3"]),
    reading("Phrase", phrase, ["phrase-4", "pac"]),
    reading("Phrase", phrasePairNotPeriod, ["pair-1", "phrase-1", "phrase-2"]),
    reading("Phrase", phrasePairNotPeriod, ["pair-2", "phrase-3", "phrase-4"]),
    reading("Phrase", doublePeriod, ["double", "pair-1", "pair-2"]),
  ],
  events: [
    ...[0, 1, 2].map((onset) => heard(onset, "")),
    heard(
      3.75,
      "",
      proposed("hc-1", 0.75, 1),
      proposed("hc-2", 1.75, 2),
      proposed("hc-3", 2.75, 3),
      proposed("pac", 3.75, 4),
      proposed("phrase-1", 0, 1),
      proposed("phrase-2", 1, 2),
      proposed("phrase-3", 2, 3),
      proposed("phrase-4", 3, 4),
      proposed("pair-1", 0, 2),
      proposed("pair-2", 2, 4),
      proposed("double", 0, 4),
    ),
  ],
} satisfies Analysis;

describe("withFormsUnder, for a double period whose pairs are not periods", () => {
  it("puts the one double period on the line under the phrases, rather than the two pairs", () => {
    expect(
      lanes(doublePeriodAnalysis, 3, undefined, new Map())
        .find((lane) => lane.layer === "Phrase")
        ?.bars.filter((bar) => bar.row === 1)
        .map((bar) => bar.belief.hypothesis.id),
    ).toEqual(["double"]);
  });
});
