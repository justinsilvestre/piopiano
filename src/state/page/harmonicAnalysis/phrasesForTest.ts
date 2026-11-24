/**
 * Phrases and groups of phrases over four measures of 4/4, all heard at the last event, on the last beat.
 * The way of hearing followed divides them into two phrases, to a half cadence at the end of measure 2 and to a perfect authentic cadence at the end of measure 4,
 * which make a period; the first may also begin on beat 3. Groups of phrases follow the same two phrases.
 * Another division, less likely, ends its phrases and groups elsewhere: at an imperfect authentic cadence in measure 2 and a half cadence at the end of measure 3.
 */
import type { Analysis, Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import {
  at,
  because,
  emerged,
  heard,
} from "#state/harmonicAnalysis/authoring.ts";
import {
  cadencedGroup,
  halfCadence,
  imperfectAuthenticCadence,
  perfectAuthenticCadence,
  phrase,
} from "#state/harmonicAnalysis/patterns/cadence.ts";
import type { Pattern } from "#state/harmonicAnalysis/patterns/pattern.ts";
import {
  antecedent,
  consequent,
  period,
  phrasePair,
  phrasePairNotPeriod,
} from "#state/harmonicAnalysis/patterns/period.ts";

const cadence = (id: string, pattern: Pattern): Hypothesis => ({
  id,
  layer: "Cadence",
  label: pattern.name,
  claim: "",
  pattern,
});

const reading = (
  layer: "Phrase" | "Group",
  pattern: Pattern,
  [id = "", ...dependsOn]: readonly string[],
  rivals: readonly string[] = [],
): Hypothesis => ({
  id,
  layer,
  label: pattern.name,
  claim: "",
  pattern,
  dependsOn,
  dependence: pattern === phrase || pattern === cadencedGroup ? "Any" : "All",
  rivals,
});

const proposed = (
  id: string,
  start: number,
  end: number | undefined,
  weight: number,
) => emerged(id, { start, end }, because("Continuity", weight, ""));

const phrases: readonly Hypothesis[] = [
  reading("Phrase", phrase, ["first", "hc"], ["other-first", "other-second"]),
  reading("Phrase", phrase, ["first-later", "hc"], ["other-first"]),
  reading("Phrase", phrase, ["second", "pac"], ["other-second"]),
  reading("Phrase", phrase, ["other-first", "iac"], ["first", "first-later"]),
  reading("Phrase", phrase, ["other-second", "hc-2"], ["first", "second"]),
  reading("Phrase", period, ["period", "first", "second"], ["pair"]),
  reading(
    "Phrase",
    phrasePairNotPeriod,
    ["pair", "first", "second"],
    ["period"],
  ),
  reading("Phrase", antecedent, ["antecedent", "period", "first"]),
  reading("Phrase", consequent, ["consequent", "period", "second"]),
  reading("Phrase", phrasePair, ["other-pair", "other-first", "other-second"]),
];

const groups: readonly Hypothesis[] = [
  reading("Group", cadencedGroup, ["group-1", "hc"], ["other-group"]),
  reading("Group", cadencedGroup, ["group-2", "pac"], ["other-group"]),
  reading(
    "Group",
    cadencedGroup,
    ["other-group", "hc-2"],
    ["group-1", "group-2"],
  ),
];

export const phrasesAnalysis = {
  title: "",
  composer: "",
  excerpt: "",
  musicXml: "",
  firstMeasureNumber: 1,
  measureLength: 1,
  beatLength: 0.25,
  length: 4,
  hypotheses: [
    cadence("hc", halfCadence),
    cadence("pac", perfectAuthenticCadence),
    cadence("iac", imperfectAuthenticCadence),
    cadence("hc-2", halfCadence),
    ...phrases,
    ...groups,
  ],
  events: [
    ...[0, at(1, 3), 1, at(2, 3), 2, at(3, 3), 3].map((onset) =>
      heard(onset, ""),
    ),
    heard(
      at(4, 4),
      "",
      proposed("hc", at(2, 4), 2, 0.9),
      proposed("pac", at(4, 4), 4, 0.9),
      proposed("iac", at(2, 2), at(2, 3), 0.5),
      proposed("hc-2", at(3, 4), 3, 0.5),
      proposed("first", 0, 2, 0.9),
      proposed("first-later", at(1, 3), 2, 0.6),
      proposed("second", 2, 4, 0.9),
      proposed("other-first", 0, at(2, 3), 0.5),
      proposed("other-second", at(2, 3), 3, 0.5),
      proposed("period", 0, 4, 0.7),
      proposed("pair", 0, 4, 0.3),
      proposed("antecedent", 0, 2, 0.9),
      proposed("consequent", 2, 4, 0.9),
      proposed("other-pair", 0, 3, 0.4),
      proposed("group-1", 0, 2, 0.9),
      proposed("group-2", 2, 4, 0.9),
      proposed("other-group", 0, 3, 0.5),
    ),
  ],
} satisfies Analysis;

/** The event at which every phrase and group is heard. */
export const LAST_EVENT = phrasesAnalysis.events.length - 1;
