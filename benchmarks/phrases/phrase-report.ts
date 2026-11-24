/** Writes as Markdown what the engine does with the experts' phrases: tables by kind of piece for the summary, and a line per phrase for a piece's report. */
import { lScoresOf } from "./l-measure.ts";
import type { PhraseFigures, PhraseResult } from "./phrase-figures.ts";
import { phraseLevelSections } from "./phrase-level-report.ts";
import type { PhraseStanding } from "./phrase-standing.ts";

/** Says in sentences where the experts' phrases come from and what the table counts. */
export const PHRASE_EXPLANATION =
  "A phrase is a fairly independent musical idea that ends with a cadence (Kostka, Payne & Almén, p. 150), so it ends where its cadence's goal chord arrives. DCML's annotators mark where each phrase begins (`{`, on its first harmony label) and ends (`}`) in their own harmonies tables; where the goal arrives decorated, as V under a six-four, they mark the end on that chord and the cadence on its resolution, so the phrase is taken to end where a cadence labelled within a measure after the mark arrives. About a fifth of DCML's phrases end with no cadence labelled there, as closing passages do; the engine's phrases always end with a cadence, so those are counted in rows of their own. DCML's phrases also sometimes hold cadences of their own inside them. The TAVERN encoders mark only where each phrase ends (`||`), so each of their phrases is taken to begin with the label after the mark before. Named: a live phrase that has reached its cadence begins within a beat of the expert's phrase, where the expert says where it begins, and its goal arrives within a beat of the expert's, as the analysis screen shows it; most likely: one of them is most likely; goal named: a live phrase has its goal within a beat of the expert's, wherever it begins; other bounds: the engine names a phrase that shares only the expert's beginning or only the goal; set aside: a phrase with the same bounds is unlikely or closed; never named: none has. At the time is a measure after the goal arrives, in hindsight after the whole piece.";

/** Said first, since these figures cannot be read beside the experts' agreement as the others are. */
const ONE_EXPERT =
  "**These are one expert's phrases.** In each piece only one expert marks phrases (DCML in the Mozart sonatas; in the variation themes the two TAVERN encoders mark the same places, so only the first is read), so how far experts agree on phrases is not measured, and no figure here has the experts' agreement beside it. Read each as how far the engine agrees with that one reading.";

const FALSE_EXPLANATION =
  "Places where a live phrase's goal arrives, in hindsight, and the expert ends no phrase within a beat, counted per minute of the music at its written tempo, beside the expert's own phrases per minute.";

type Kind = Readonly<{ kind: string; figures: readonly PhraseFigures[] }>;

const ENDINGS = [
  { name: "with the expert's cadence", cadence: true },
  { name: "without a cadence", cadence: false },
  { name: "cadences not labelled", cadence: undefined },
] as const;

/** The summary's section on phrases, by kind of piece and the expert whose phrases are read. */
export function phraseSection(kinds: readonly Kind[]): readonly string[] {
  return [
    "## Phrases, as one expert marks them",
    ONE_EXPERT,
    PHRASE_EXPLANATION,
    referenceTable(kinds),
    "### Phrase ends no expert gives",
    FALSE_EXPLANATION,
    falseTable(kinds),
    ...phraseLevelSections(kinds),
  ];
}

const expertsOf = (figures: readonly PhraseFigures[]) => [
  ...new Set(figures.flatMap((each) => each.expert ?? [])),
];

function referenceTable(kinds: readonly Kind[]): string {
  const rows = kinds.flatMap(({ kind, figures }) =>
    expertsOf(figures).flatMap((expert) =>
      ENDINGS.flatMap(({ name, cadence }) => {
        const phrases = figures
          .filter((each) => each.expert === expert)
          .flatMap((each) => each.references)
          .filter((each) => each.cadence === cadence);
        return phrases.length === 0
          ? []
          : [`| ${kind} | ${expert} | ${name} | ${cellsOf(phrases)} |`];
      }),
    ),
  );
  return [
    "| Kind | Expert | Ends | Phrases | Named at the time | Named in hindsight | Most likely at the time | Most likely in hindsight | Goal named, at the time / in hindsight | Other bounds, at the time / in hindsight | Set aside, at the time / in hindsight | Never named, at the time / in hindsight |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|",
    ...rows,
  ].join("\n");
}

function cellsOf(phrases: readonly PhraseResult[]): string {
  const share = (isMet: (each: PhraseResult) => boolean) =>
    countShare(phrases.filter(isMet).length, phrases.length);
  const at =
    (moment: "atTheTime" | "hindsight", standings: readonly PhraseStanding[]) =>
    (each: PhraseResult) =>
      standings.includes(each[moment]);
  const both = (standing: PhraseStanding) =>
    `${share(at("atTheTime", [standing]))} / ${share(at("hindsight", [standing]))}`;
  return [
    phrases.length,
    share(at("atTheTime", NAMED)),
    share(at("hindsight", NAMED)),
    share(at("atTheTime", ["MostLikely"])),
    share(at("hindsight", ["MostLikely"])),
    `${share((each) => each.goalAtTheTime)} / ${share((each) => each.goalInHindsight)}`,
    both("OtherBounds"),
    both("SetAside"),
    both("NeverNamed"),
  ].join(" | ");
}

function falseTable(kinds: readonly Kind[]): string {
  const rows = kinds.flatMap(({ kind, figures }) =>
    expertsOf(figures).map((expert) => {
      const pieces = figures.filter((each) => each.expert === expert);
      const minutes = pieces.reduce((sum, each) => sum + each.minutes, 0);
      const count = (of: (each: PhraseFigures) => readonly unknown[]) =>
        pieces.reduce((sum, each) => sum + of(each).length, 0);
      const perMinute = (places: number) =>
        minutes === 0 ? "–" : (places / minutes).toFixed(2);
      const own = count((each) => each.references);
      const ends = count((each) => each.falseInHindsight);
      return `| ${kind} | ${expert} | ${minutes.toFixed(1)} | ${perMinute(own)} | ${ends} | ${perMinute(ends)} |`;
    }),
  );
  return [
    "| Kind | Expert | Minutes | The expert's phrases per minute | Phrase ends no expert gives, in hindsight | Per minute |",
    "|---|---|---|---|---|---|",
    ...rows,
  ].join("\n");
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
  const ending = (each: PhraseResult) =>
    each.cadence === false ? " (no cadence)" : "";
  return [
    `${figures.expert}'s phrases:`,
    figures.references
      .map(
        (each) =>
          `- ${each.where}${ending(each)}: at the time ${STANDINGS[each.atTheTime]}; in hindsight ${STANDINGS[each.hindsight]}.`,
      )
      .join("\n"),
    `Phrase ends no expert gives, in hindsight: ${figures.falseInHindsight.length === 0 ? "none" : figures.falseInHindsight.join(", ")}.`,
    levelLine(figures),
  ];
}

const countShare = (part: number, whole: number) =>
  `${part} (${whole === 0 ? 0 : Math.round((part / whole) * 100)}%)`;

/** The level that matches the expert's phrases best, and the L-measure against the engine's levels, in hindsight. */
function levelLine(figures: PhraseFigures): string {
  const level = `The level of the engine's grouping that matches best: ${figures.bestLevel}.`;
  if (figures.triples === undefined) return level;
  const { precision, recall, f } = lScoresOf(figures.triples);
  return `${level} L-precision ${precision.toFixed(3)}, L-recall ${recall.toFixed(3)}, L-measure ${f.toFixed(3)}.`;
}
