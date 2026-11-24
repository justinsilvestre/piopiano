/** Writes as Markdown what the engine does at the moments experts label single ideas: a table by idea, and a line per moment it leaves unseen. */
import { keyName } from "#state/harmonicAnalysis/patterns/key.ts";
import type { Idea } from "../references/idea-of-label.ts";
import type {
  Agreement,
  IdeaResult,
  MomentStanding,
  StandingThen,
} from "./idea-moments.ts";

/** Says in sentences what the table's figures are. */
export const IDEA_EXPLANATION =
  "Moments are the labels in which an expert writes an applied dominant or leading-tone chord, a Neapolitan, an augmented sixth chord, a chord borrowed from the parallel minor in a major key (Kostka, Payne, and Almén, pp. 358 and 361), a cadential six-four (written Cad64, or a tonic six-four followed by the dominant), or a change of key. A slash inside a figure, as in V4/3 for V⁴₃ or vii/o7 for viiø⁷, belongs to the figure and does not make the chord an applied one. Both experts: the other expert names the same chord in the same key there (for a change of key, the same new key within a measure); other key: the same chord under another key; one expert: something else; only expert: the piece has one analysis. Offered: the expert's chord (or new key) is held by a live hypothesis at the moment, preferred or not; preferred: the likeliest way of hearing takes the expert's chord in the expert's key; preferred under another key: it takes the chord, under another key. The engine's key at applied chords: the key the likeliest way takes at the time, the home key, the key applied to, or another. Shares are of the moments in the row.";

const IDEAS: Readonly<Record<Idea, string>> = {
  Applied: "applied chord",
  Neapolitan: "Neapolitan",
  AugmentedSixth: "augmented sixth chord",
  Mixture: "chord of mode mixture",
  CadentialSixFour: "cadential six-four",
  KeyChange: "change of key to",
};

const AGREEMENTS: Readonly<Record<Agreement, string>> = {
  Both: "both experts",
  SameChordOtherKey: "other key",
  OneExpert: "one expert",
  OnlyExpert: "only expert",
};

const STANDINGS: Readonly<Record<MomentStanding, string>> = {
  Preferred: "preferred",
  PreferredOtherKey: "preferred under another key",
  RankedBehind: "kept behind another reading",
  SetAside: "set aside",
  NeverOpened: "never opened",
};

export function ideaTable(
  kinds: readonly Readonly<{ kind: string; results: readonly IdeaResult[] }>[],
): string {
  const rows = (Object.keys(IDEAS) as Idea[]).flatMap((idea) =>
    kinds.flatMap(({ kind, results }) =>
      (Object.keys(AGREEMENTS) as Agreement[]).flatMap((agreement) => {
        const moments = results.filter(
          (each) => each.idea === idea && each.agreement === agreement,
        );
        return moments.length === 0
          ? []
          : [
              `| ${IDEAS[idea]} | ${kind} | ${AGREEMENTS[agreement]} | ${cellsOf(moments)} |`,
            ];
      }),
    ),
  );
  return [
    "| Idea | Kind | Experts | Moments | Offered at the time | Offered in hindsight | Preferred at the time | Preferred in hindsight | Preferred under another key, at the time / in hindsight | Set aside, at the time / in hindsight | Never opened, at the time / in hindsight | Engine's key at applied chords: home / applied to / other |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|",
    ...rows,
  ].join("\n");
}

function cellsOf(moments: readonly IdeaResult[]): string {
  const count = (
    moment: "atTheTime" | "hindsight",
    isMet: (each: StandingThen) => boolean,
  ) => moments.filter((each) => isMet(each[moment])).length;
  const counted = (isMet: (each: StandingThen) => boolean) =>
    `${countShare(count("atTheTime", isMet), moments.length)} / ${countShare(count("hindsight", isMet), moments.length)}`;
  const isStanding = (standing: MomentStanding) => (each: StandingThen) =>
    each.standing === standing;
  const isOffered = (each: StandingThen) =>
    ["Preferred", "PreferredOtherKey", "RankedBehind"].includes(each.standing);
  const applied = moments.filter((each) => each.idea === "Applied");
  const keyCount = (heard: StandingThen["appliedKeyHeard"]) =>
    applied.filter((each) => each.atTheTime.appliedKeyHeard === heard).length;
  return [
    moments.length,
    countShare(count("atTheTime", isOffered), moments.length),
    countShare(count("hindsight", isOffered), moments.length),
    countShare(count("atTheTime", isStanding("Preferred")), moments.length),
    countShare(count("hindsight", isStanding("Preferred")), moments.length),
    counted(isStanding("PreferredOtherKey")),
    counted(isStanding("SetAside")),
    counted(isStanding("NeverOpened")),
    applied.length === 0
      ? "–"
      : `${keyCount("Home")} / ${keyCount("AppliedTo")} / ${keyCount("Other")}`,
  ].join(" | ");
}

/** One moment as a readable line, with where the engine leaves the expert's reading at the time and in hindsight. */
export function ideaLine(result: IdeaResult): string {
  const what =
    result.idea === "KeyChange"
      ? `${IDEAS.KeyChange} ${keyName(result.key)} (${result.numeral})`
      : `${IDEAS[result.idea]} ${result.numeral} in ${keyName(result.key)}`;
  return `- m${result.measure} b${Number(result.beat.toFixed(2))}: ${what} (${result.expert}; ${AGREEMENTS[result.agreement]}): at the time ${STANDINGS[result.atTheTime.standing]}; in hindsight ${STANDINGS[result.hindsight.standing]}.`;
}

/** Whether the engine leaves the expert's reading unseen at the moment, at the time or in hindsight. */
export const isUnseen = (result: IdeaResult) =>
  [result.atTheTime, result.hindsight].some(
    (each) => each.standing === "SetAside" || each.standing === "NeverOpened",
  );

const countShare = (part: number, whole: number) =>
  `${part} (${whole === 0 ? 0 : Math.round((part / whole) * 100)}%)`;
