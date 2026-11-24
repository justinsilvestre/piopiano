/** Writes as Markdown whether the engine names the experts' single ideas through the ideas' own patterns, not only through their chords. */
import { keyName } from "#state/harmonicAnalysis/patterns/key.ts";
import type { Idea } from "../references/idea-of-label.ts";
import type { IdeaResult, StandingThen } from "./idea-moments.ts";
import type { PatternStanding } from "./idea-pattern.ts";

/** Says in sentences what the table's figures are. */
export const IDEA_PATTERN_EXPLANATION =
  "For the ideas the engine has a pattern of its own for, where the engine stands with that pattern at the expert's moment, beyond the chord: at a cadential six-four, its own cadential six-four in the expert's key, the tonic six-four that embellishes the dominant after it (Burstein & Straus, p. 224; Kostka, Payne & Almén, p. 135); at an applied chord, the tonicization of the chord it applies to, in the expert's key (Burstein & Straus, p. 341; Kostka, Payne & Almén, p. 256). The moment is the expert's label as a whole: the pattern counts where it spans any event within the label. The pattern is scored as an engine hypothesis, as chords are: offered, a live hypothesis of it spans the moment, preferred or not; preferred: the engine's likeliest way of hearing takes it; dropped: offered at the time and not in hindsight; set aside: only an unlikely or closed one spans the moment; never offered: none does. At the time is a measure after the label ends, since the pattern rests on the chord that follows. Chord without the idea: in hindsight the engine offers the expert's chord but does not offer the idea. Offered only after the label's first event: offered within the label, but by no hypothesis that spans the label's first event. Experts are as in the table above.";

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
    "| Idea | Kind | Experts | Moments | Offered at the time | Offered in hindsight | Preferred at the time | Preferred in hindsight | Dropped | Chord without the idea, in hindsight | Set aside, at the time / in hindsight | Never offered, at the time / in hindsight | Offered only after the label's first event, at the time / in hindsight |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|---|",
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
    share(at("atTheTime", OFFERED)),
    share(at("hindsight", OFFERED)),
    share(at("atTheTime", ["Preferred"])),
    share(at("hindsight", ["Preferred"])),
    share(
      (each) =>
        at("atTheTime", OFFERED)(each) && !at("hindsight", OFFERED)(each),
    ),
    share(
      (each) =>
        isChordOffered(each.hindsight) && !at("hindsight", OFFERED)(each),
    ),
    both("SetAside"),
    both("NeverOffered"),
    `${share(isOfferedLate("atTheTime"))} / ${share(isOfferedLate("hindsight"))}`,
  ].join(" | ");
}

const OFFERED: readonly PatternStanding[] = ["Preferred", "Offered"];

/** Whether the pattern is offered within the label but not by its first event. */
const isOfferedLate =
  (moment: "atTheTime" | "hindsight") => (each: IdeaResult) =>
    each.pattern !== undefined &&
    OFFERED.includes(each.pattern[moment]) &&
    !OFFERED.includes(each.pattern.byFirstEvent[moment]);

const isChordOffered = (each: StandingThen) =>
  ["Preferred", "PreferredOtherKey", "RankedBehind"].includes(each.standing);

const countShare = (part: number, whole: number) =>
  `${part} (${whole === 0 ? 0 : Math.round((part / whole) * 100)}%)`;

const STANDINGS: Readonly<Record<PatternStanding, string>> = {
  Preferred: "preferred",
  Offered: "offered, not preferred",
  SetAside: "set aside",
  NeverOffered: "never offered",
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

/** Whether the engine does not offer the idea's own pattern in hindsight. */
export const isPatternUnoffered = (result: IdeaResult) =>
  result.pattern !== undefined && !OFFERED.includes(result.pattern.hindsight);
