/** Writes as Markdown the expert's phrases against each level of the engine's grouping, the two-level L-measure, and what the engine begins where the expert's phrases overlap. */
import { lScoresOf } from "./l-measure.ts";
import type { PhraseFigures, PhraseResult } from "./phrase-figures.ts";
import { PHRASE_LEVELS } from "./phrase-levels.ts";
import type { PhraseStanding } from "./phrase-standing.ts";

type Kind = Readonly<{ kind: string; figures: readonly PhraseFigures[] }>;

const LEVEL_EXPLANATION =
  "The same figures against each level of the engine's grouping (level 1 the engine's phrase, which any cadence may end, level 2 its cadenced group, one or more phrases a structural cadence closes), and against the level that matches the expert's phrases best in each piece: the one with the greater harmonic mean of the share of the expert's phrases with both bounds named and the share of its own goals at an expert's phrase end, in hindsight, the higher level where they tie (after Pearce, Müllensiefen & Wiggins 2010, §4.2).";

const LEVEL_FALSE_EXPLANATION =
  "Phrase ends no expert gives, in hindsight, at each level and at the best-matching one, with the number of pieces in which each level matches best.";

const L_EXPLANATION =
  "McFee et al.'s L-measure (2017, §3.2.1), the mean over the pieces: the expert's hierarchy is the whole piece over the expert's phrases, the engine's the whole piece over each of its levels with a phrase on its best path in hindsight, each level cut where its phrases begin and where their goals arrive, in frames of a quarter measure; L-recall is the share of the expert's comparisons (frame q is grouped deeper with i than with j) the engine makes too, L-precision the share of the engine's the expert makes, and 1 means the same hierarchy.";

const OVERLAP_EXPLANATION =
  "The expert's phrases that begin on the goal of the phrase before (DCML's `}{`): both bounds named as in the first table, then whether a live phrase of any level begins within a beat of the expert's beginning, at the time (a measure after) and in hindsight, and whether in hindsight none does but one begins right after a live phrase whose goal is the goal of the phrase before.";

const ENDINGS = [
  { name: "with the expert's cadence", cadence: true },
  { name: "without a cadence", cadence: false },
  { name: "cadences not labelled", cadence: undefined },
] as const;

const BEST = "best-matching level";

/** The sections on levels, the L-measure and overlaps, to follow the phrase section's own tables. */
export function phraseLevelSections(kinds: readonly Kind[]): readonly string[] {
  return [
    "### The expert's phrases against each level of the engine's grouping",
    LEVEL_EXPLANATION,
    levelTable(kinds),
    "### Phrase ends no expert gives, by level",
    LEVEL_FALSE_EXPLANATION,
    levelFalseTable(kinds),
    "### Two-level L-measure",
    L_EXPLANATION,
    lTable(kinds),
    "### Phrases begun on the goal of the phrase before",
    OVERLAP_EXPLANATION,
    overlapTable(kinds),
  ];
}

type Row = Readonly<{
  kind: string;
  expert: string;
  pieces: readonly PhraseFigures[];
}>;

const rowsOf = (kinds: readonly Kind[]): readonly Row[] =>
  kinds.flatMap(({ kind, figures }) =>
    [...new Set(figures.flatMap((each) => each.expert ?? []))].map(
      (expert) => ({
        kind,
        expert,
        pieces: figures.filter((each) => each.expert === expert),
      }),
    ),
  );

/** Each way of choosing a level in a piece: each level in turn, then the best-matching one. */
const CHOICES = [
  ...PHRASE_LEVELS.map((level) => ({
    name: `level ${level}`,
    levelOf: () => level,
  })),
  { name: BEST, levelOf: (piece: PhraseFigures) => piece.bestLevel },
];

const atChoice = (piece: PhraseFigures, choice: (typeof CHOICES)[number]) =>
  piece.levels.find((each) => each.level === choice.levelOf(piece));

function levelTable(kinds: readonly Kind[]): string {
  const rows = rowsOf(kinds).flatMap(({ kind, expert, pieces }) =>
    ENDINGS.flatMap(({ name, cadence }) =>
      CHOICES.flatMap((choice) => {
        const phrases = pieces
          .flatMap((piece) => atChoice(piece, choice)?.references ?? [])
          .filter((each) => each.cadence === cadence);
        return phrases.length === 0
          ? []
          : [
              `| ${kind} | ${expert} | ${name} | ${choice.name} | ${cellsOf(phrases)} |`,
            ];
      }),
    ),
  );
  return [
    "| Kind | Expert | Ends | Level | Phrases | Named, at the time / in hindsight | Most likely, at the time / in hindsight | Goal named, at the time / in hindsight | Never named, at the time / in hindsight |",
    "|---|---|---|---|---|---|---|---|---|",
    ...rows,
  ].join("\n");
}

function cellsOf(phrases: readonly PhraseResult[]): string {
  const share = (isMet: (each: PhraseResult) => boolean) =>
    countShare(phrases.filter(isMet).length, phrases.length);
  const both = (standings: readonly PhraseStanding[]) =>
    `${share((each) => standings.includes(each.atTheTime))} / ${share((each) => standings.includes(each.hindsight))}`;
  return [
    phrases.length,
    both(["MostLikely", "Named"]),
    both(["MostLikely"]),
    `${share((each) => each.goalAtTheTime)} / ${share((each) => each.goalInHindsight)}`,
    both(["NeverNamed"]),
  ].join(" | ");
}

function levelFalseTable(kinds: readonly Kind[]): string {
  const rows = rowsOf(kinds).flatMap(({ kind, expert, pieces }) => {
    const minutes = pieces.reduce((sum, each) => sum + each.minutes, 0);
    return CHOICES.map((choice) => {
      const ends = pieces.reduce(
        (sum, piece) =>
          sum + (atChoice(piece, choice)?.falseInHindsight.length ?? 0),
        0,
      );
      const best =
        choice.name === BEST
          ? "–"
          : pieces.filter((piece) => piece.bestLevel === choice.levelOf(piece))
              .length;
      return `| ${kind} | ${expert} | ${choice.name} | ${ends} | ${minutes === 0 ? "–" : (ends / minutes).toFixed(2)} | ${best} |`;
    });
  });
  return [
    "| Kind | Expert | Level | Phrase ends no expert gives, in hindsight | Per minute | Pieces where it matches best |",
    "|---|---|---|---|---|---|",
    ...rows,
  ].join("\n");
}

function lTable(kinds: readonly Kind[]): string {
  const rows = rowsOf(kinds).flatMap(({ kind, expert, pieces }) => {
    const scores = pieces.flatMap((each) =>
      each.triples === undefined ? [] : [lScoresOf(each.triples)],
    );
    if (scores.length === 0) return [];
    const mean = (of: (each: (typeof scores)[number]) => number) =>
      (scores.reduce((sum, each) => sum + of(each), 0) / scores.length).toFixed(
        3,
      );
    return [
      `| ${kind} | ${expert} | ${scores.length} | ${mean((each) => each.precision)} | ${mean((each) => each.recall)} | ${mean((each) => each.f)} |`,
    ];
  });
  return [
    "| Kind | Expert | Pieces | L-precision | L-recall | L-measure |",
    "|---|---|---|---|---|---|",
    ...rows,
  ].join("\n");
}

function overlapTable(kinds: readonly Kind[]): string {
  const rows = rowsOf(kinds).flatMap(({ kind, expert, pieces }) => {
    const elided = pieces.flatMap((piece) =>
      piece.references.flatMap((each) =>
        each.overlap === undefined ? [] : [{ ...each, ...each.overlap }],
      ),
    );
    if (elided.length === 0) return [];
    const count = (isMet: (each: (typeof elided)[number]) => boolean) =>
      countShare(elided.filter(isMet).length, elided.length);
    return [
      `| ${kind} | ${expert} | ${elided.length} | ${count((each) => each.hindsight === "MostLikely" || each.hindsight === "Named")} | ${count((each) => each.hindsight === "MostLikely")} | ${count((each) => each.hindsight === "NeverNamed")} | ${count((each) => each.startAtTheTime)} / ${count((each) => each.startInHindsight)} | ${count((each) => each.afterGoalInHindsight)} |`,
    ];
  });
  return [
    "| Kind | Expert | Phrases begun on the goal before | Both bounds named in hindsight | Most likely in hindsight | Never named in hindsight | A phrase begun there, at the time / in hindsight | Begun after the goal instead, in hindsight |",
    "|---|---|---|---|---|---|---|---|",
    ...rows,
  ].join("\n");
}

const countShare = (part: number, whole: number) =>
  `${part} (${whole === 0 ? 0 : Math.round((part / whole) * 100)}%)`;
