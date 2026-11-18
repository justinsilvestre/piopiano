/** Writes as Markdown whether the engine names the experts' single ideas through the ideas' own patterns, not only through their chords. */
import { keyName } from "#state/harmonicAnalysis/patterns/key.ts";
import type { IdeaResult, StandingThen } from "./idea-moments.ts";
import type { Idea } from "./idea-of-label.ts";
import type { PatternStanding } from "./idea-pattern.ts";

/** Says in sentences what the table's figures are. */
export const IDEA_PATTERN_EXPLANATION =
  "For the ideas the engine has a pattern of its own for, whether it names that pattern at the expert's moment, beyond the chord: at a cadential six-four, its own cadential six-four in the expert's key, the tonic six-four that embellishes the dominant after it (Burstein & Straus, p. 224; Kostka, Payne & Almén, p. 135); at an applied chord, the tonicization of the chord it applies to, in the expert's key (Burstein & Straus, p. 341; Kostka, Payne & Almén, p. 256). Named: a live hypothesis of the pattern spans the moment and the analysis screen shows it; most likely: its likelihood is the greatest, given only for the tonicization, since the screen draws a cadential six-four only where the interpretation it follows takes it; held but not shown: it is live, but the screen leaves it out, as its row of numerals and functions shows only what the likeliest way of hearing takes (a tonicization, in the row of keys, is shown wherever it is live). At the time is a measure after the label ends, since the pattern rests on the chord that follows. Chord without the idea: in hindsight the engine offers the expert's chord but does not name the idea. Experts are as in the table above.";

const IDEAS: Partial<Record<Idea, string>> = {
  CadentialSixFour: "cadential six-four",
  Applied: "applied chord",
};

const AGREEMENTS = {
  Both: "both experts",
  SameChordOtherKey: "other key",
  OneExpert: "one expert",
  OnlyExpert: "only expert",
} as const;

export function ideaPatternTable(
  kinds: readonly Readonly<{ kind: string; results: readonly IdeaResult[] }>[],
): string {
  const rows = (Object.keys(IDEAS) as Idea[]).flatMap((idea) =>
    kinds.flatMap(({ kind, results }) =>
      (Object.keys(AGREEMENTS) as (keyof typeof AGREEMENTS)[]).flatMap(
        (agreement) => {
          const moments = results.filter(
            (each) =>
              each.idea === idea &&
              each.agreement === agreement &&
              each.pattern !== undefined,
          );
          return moments.length === 0
            ? []
            : [
                `| ${IDEAS[idea]} | ${kind} | ${AGREEMENTS[agreement]} | ${cellsOf(moments)} |`,
              ];
        },
      ),
    ),
  );
  return [
    "| Idea | Kind | Experts | Moments | Named at the time | Named in hindsight | Most likely at the time | Most likely in hindsight | Chord without the idea, in hindsight | Held but not shown, at the time / in hindsight | Set aside, at the time / in hindsight | Never named, at the time / in hindsight |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|",
    ...rows,
  ].join("\n");
}

function cellsOf(moments: readonly IdeaResult[]): string {
  const share = (isMet: (each: IdeaResult) => boolean) =>
    countShare(moments.filter(isMet).length, moments.length);
  const at =
    (
      moment: "atTheTime" | "hindsight",
      standings: readonly PatternStanding[],
    ) =>
    (each: IdeaResult) =>
      each.pattern !== undefined && standings.includes(each.pattern[moment]);
  const both = (standing: PatternStanding) =>
    `${share(at("atTheTime", [standing]))} / ${share(at("hindsight", [standing]))}`;
  return [
    moments.length,
    share(at("atTheTime", NAMED)),
    share(at("hindsight", NAMED)),
    ...(moments.some((each) => HAS_NO_RANKING.includes(each.idea))
      ? ["–", "–"]
      : [
          share(at("atTheTime", ["MostLikely"])),
          share(at("hindsight", ["MostLikely"])),
        ]),
    share(
      (each) => isChordOffered(each.hindsight) && !at("hindsight", NAMED)(each),
    ),
    both("Hidden"),
    both("SetAside"),
    both("NeverNamed"),
  ].join(" | ");
}

/**
 * The ideas whose pattern the screen draws only where the interpretation it follows takes it, so that one drawn is always the likeliest there
 * and a share most likely would say nothing more.
 */
const HAS_NO_RANKING: readonly Idea[] = ["CadentialSixFour"];

const NAMED: readonly PatternStanding[] = ["MostLikely", "Named"];

const isChordOffered = (each: StandingThen) =>
  ["Preferred", "PreferredOtherKey", "RankedBehind"].includes(each.standing);

const countShare = (part: number, whole: number) =>
  `${part} (${whole === 0 ? 0 : Math.round((part / whole) * 100)}%)`;

const STANDINGS: Readonly<Record<PatternStanding, string>> = {
  MostLikely: "named, most likely",
  Named: "named",
  Hidden: "held but not shown",
  SetAside: "set aside",
  NeverNamed: "never named",
};

/** One moment as a readable line, with where the idea's own pattern stands at the time and in hindsight. */
export function ideaPatternLine(result: IdeaResult): string {
  const { pattern } = result;
  const standings =
    pattern === undefined
      ? "no pattern of its own"
      : `at the time ${STANDINGS[pattern.atTheTime]}; in hindsight ${STANDINGS[pattern.hindsight]}`;
  return `- m${result.measure} b${Number(result.beat.toFixed(2))}: ${IDEAS[result.idea] ?? result.idea} ${result.numeral} in ${keyName(result.key)} (${result.expert}; ${AGREEMENTS[result.agreement]}): ${standings}.`;
}

/** Whether the engine leaves the idea's own pattern unnamed in hindsight. */
export const isPatternUnnamed = (result: IdeaResult) =>
  result.pattern !== undefined && !NAMED.includes(result.pattern.hindsight);
