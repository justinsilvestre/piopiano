/** Writes as Markdown what the engine does with the experts' phrases: a table by kind of piece for the summary, and a line per phrase for a piece's report. */
import type { PhraseFigures, PhraseResult } from "./phrase-figures.ts";
import type { PhraseStanding } from "./phrase-standing.ts";

/** Says in sentences where the experts' phrases come from and what the table counts. */
export const PHRASE_EXPLANATION =
  "A phrase is a fairly independent musical idea that ends with a cadence (Kostka, Payne & Almén, p. 150), so it ends where its cadence's goal chord arrives. DCML's annotators mark where each phrase begins (`{`) and ends (`}`) in their own harmonies tables; the TAVERN encoders mark only where each phrase ends (`||`), so each of their phrases is taken to begin with the label after the mark before. No other expert marks phrases, so each piece's phrases are one expert's, and the experts' agreement on them is not measured. Named: a live phrase that has reached its cadence begins within a beat of the expert's phrase, where the expert says where it begins, and its goal arrives within a beat of the expert's, as the analysis screen shows it; most likely: one of them is most likely; other bounds: the engine names a phrase that shares only the expert's beginning or only the goal; set aside: a phrase with the same bounds is unlikely or closed; never named: none has. At the time is a measure after the goal arrives, in hindsight after the whole piece. Phrase ends no expert gives: places where a live phrase's goal arrives, in hindsight, and the expert ends no phrase within a beat, counted per minute of the music at its written tempo.";

type Kind = Readonly<{ kind: string; figures: readonly PhraseFigures[] }>;

/** The summary's section on phrases, by kind of piece and the expert whose phrases are read. */
export function phraseSection(kinds: readonly Kind[]): readonly string[] {
  const rows = kinds.flatMap(({ kind, figures }) => {
    const experts = [...new Set(figures.flatMap((each) => each.expert ?? []))];
    return experts.map((expert) => {
      const pieces = figures.filter((each) => each.expert === expert);
      return `| ${kind} | ${expert} | ${cellsOf(pieces)} |`;
    });
  });
  return [
    "## Phrases",
    PHRASE_EXPLANATION,
    [
      "| Kind | Expert | Phrases | Named at the time | Named in hindsight | Most likely at the time | Most likely in hindsight | Other bounds, at the time / in hindsight | Set aside, at the time / in hindsight | Never named, at the time / in hindsight | Minutes | Phrase ends no expert gives, in hindsight | Per minute |",
      "|---|---|---|---|---|---|---|---|---|---|---|---|---|",
      ...rows,
    ].join("\n"),
  ];
}

function cellsOf(pieces: readonly PhraseFigures[]): string {
  const phrases = pieces.flatMap((each) => each.references);
  const share = (isMet: (each: PhraseResult) => boolean) =>
    countShare(phrases.filter(isMet).length, phrases.length);
  const at =
    (moment: "atTheTime" | "hindsight", standings: readonly PhraseStanding[]) =>
    (each: PhraseResult) =>
      standings.includes(each[moment]);
  const both = (standing: PhraseStanding) =>
    `${share(at("atTheTime", [standing]))} / ${share(at("hindsight", [standing]))}`;
  const minutes = pieces.reduce((sum, each) => sum + each.minutes, 0);
  const falseEnds = pieces.reduce(
    (sum, each) => sum + each.falseInHindsight.length,
    0,
  );
  return [
    phrases.length,
    share(at("atTheTime", NAMED)),
    share(at("hindsight", NAMED)),
    share(at("atTheTime", ["MostLikely"])),
    share(at("hindsight", ["MostLikely"])),
    both("OtherBounds"),
    both("SetAside"),
    both("NeverNamed"),
    minutes.toFixed(1),
    falseEnds,
    minutes === 0 ? "–" : (falseEnds / minutes).toFixed(2),
  ].join(" | ");
}

const NAMED: readonly PhraseStanding[] = ["MostLikely", "Named"];

const STANDINGS: Readonly<Record<PhraseStanding, string>> = {
  MostLikely: "named, most likely",
  Named: "named",
  OtherBounds: "other bounds only",
  SetAside: "set aside",
  NeverNamed: "never named",
};

/** A piece's phrases as lines: each of the expert's phrases, then where the engine's phrases end where the expert's do not. */
export function phraseLines(figures: PhraseFigures): readonly string[] {
  if (figures.expert === undefined) return ["No expert marks phrases here."];
  return [
    `${figures.expert}'s phrases:`,
    figures.references
      .map(
        (each) =>
          `- ${each.where}: at the time ${STANDINGS[each.atTheTime]}; in hindsight ${STANDINGS[each.hindsight]}.`,
      )
      .join("\n"),
    `Phrase ends no expert gives, in hindsight: ${figures.falseInHindsight.length === 0 ? "none" : figures.falseInHindsight.join(", ")}.`,
  ];
}

const countShare = (part: number, whole: number) =>
  `${part} (${whole === 0 ? 0 : Math.round((part / whole) * 100)}%)`;
