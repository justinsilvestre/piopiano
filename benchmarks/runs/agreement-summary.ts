/** Writes the summary of a run as Markdown: by kind of piece and by piece, what the engine offers and prefers beside the experts' readings. */
import { cadenceSections } from "../cadences/cadence-report.ts";
import {
  IDEA_PATTERN_EXPLANATION,
  ideaPatternTable,
} from "../ideas/idea-pattern-report.ts";
import { IDEA_EXPLANATION, ideaTable } from "../ideas/idea-report.ts";
import { pedalSection } from "../ideas/pedal-report.ts";
import { phraseSection } from "../phrases/phrase-report.ts";
import { summedCopyYields } from "../readings/copy-yield.ts";
import {
  COPY_RELATION_SECTION,
  COPY_YIELD_EXPLANATION,
  copyRelationTable,
  copyRuleTable,
} from "../readings/copy-yield-report.ts";
import {
  SEGMENTATION_EXPLANATION,
  type SegmentationRow,
  segmentationTable,
} from "../readings/segmentation-report.ts";
import { isClearlyAligned } from "../references/label-fit.ts";
import { type PieceResult, sections } from "./summary-sections.ts";

export type { PieceResult } from "./summary-sections.ts";

/** A piece of the set that was not measured or not counted, and why. */
export type LeftOut = Readonly<{ name: string; reason: string }>;

/** Printed at the top of every summary, since a share of agreement with one expert is easily read as a score out of 100. */
export const READING_THE_FIGURES =
  "**How to read these figures.** An expert's labels are one reading of the piece, and independent experts differ from each other, so 100% is not the target and no figure here is a score on its own. Read each figure beside the experts' agreement with each other on the same kind of piece, given below, and beside the same figure before a change. The engine offers several readings of a passage, so every table begins with whether the experts' reading is among those it offers, and gives the reading it prefers after, as one of them. The measure of success is the section \"Harmonic analysis\" of `docs/soundness.md`.";

/** Whether the piece counts in the totals: it was measured, and each analysis clearly lines up with its score. */
export const isCounted = (piece: PieceResult) =>
  piece.experts.every((each) => isClearlyAligned(each.alignment));

/** The summary of a run, by kind of piece and by piece. */
export const summaryMarkdown = (
  title: string,
  pieces: readonly PieceResult[],
  leftOut: readonly LeftOut[],
) => markdownOf(title, pieces, leftOut, true);

/** The summary of a run by kind of piece alone, for a set whose passages are not to be looked at. */
export const totalsMarkdown = (
  title: string,
  pieces: readonly PieceResult[],
  leftOut: readonly LeftOut[],
) => markdownOf(title, pieces, leftOut, false);

function markdownOf(
  title: string,
  pieces: readonly PieceResult[],
  leftOut: readonly LeftOut[],
  showsPieces: boolean,
): string {
  const counted = pieces.filter(isCounted);
  const kinds = [...new Set(counted.map((piece) => piece.kind))];
  const byKind = kinds.map((kind) => ({
    name: kind,
    pieces: counted.filter((piece) => piece.kind === kind),
  }));
  const ideasByKind = byKind.map(({ name, pieces }) => ({
    kind: name,
    results: pieces.flatMap((piece) => piece.ideas),
  }));
  const byPiece = counted.map((piece) => ({
    name: piece.name,
    pieces: [piece],
  }));
  return [
    `# ${title}`,
    READING_THE_FIGURES,
    "Each piece is analysed from its first measure to its end (a theme to its last measure), as written: each measure once, the last of each set of endings, no repeats. Labels are placed by the measures' positions in the score, numbered as the experts number them.",
    "## By kind",
    ...sections(byKind, showsPieces ? "withPieceNames" : "withoutPieceNames"),
    "### Where the preferred chords change, against each expert",
    SEGMENTATION_EXPLANATION,
    segmentationTable(byKind.flatMap(segmentationRowsOf)),
    ...copyYieldSections(byKind),
    "## Single ideas at the moments experts label them",
    IDEA_EXPLANATION,
    ideaTable(ideasByKind),
    "### The ideas named as patterns, not only as chords",
    IDEA_PATTERN_EXPLANATION,
    ideaPatternTable(ideasByKind),
    ...cadenceSections(
      byKind.map(({ name, pieces }) => ({
        kind: name,
        figures: pieces.map((piece) => piece.cadences),
      })),
    ),
    ...phraseSection(
      byKind.map(({ name, pieces }) => ({
        kind: name,
        figures: pieces.map((piece) => piece.phrases),
      })),
    ),
    ...pedalSection(
      byKind.map(({ name, pieces }) => ({
        kind: name,
        figures: pieces.map((piece) => piece.pedals),
      })),
    ),
    ...(showsPieces ? ["## By piece", ...sections(byPiece, "none")] : []),
    "## How each analysis lines up with its score",
    alignmentTable(pieces),
    "## Left out of the totals",
    leftOutList([...leftOut, ...misaligned(pieces)]),
    "",
  ].join("\n\n");
}

/** The copies' yield by kind, by relation and then by rule. */
function copyYieldSections(
  byKind: readonly Readonly<{ name: string; pieces: readonly PieceResult[] }>[],
): readonly string[] {
  const rows = byKind.map(({ name, pieces }) => ({
    name,
    copies: summedCopyYields(pieces.map((piece) => piece.copies)),
  }));
  return [
    `### ${COPY_RELATION_SECTION}`,
    COPY_YIELD_EXPLANATION,
    copyRelationTable(rows),
    "### Chords offered behind others, by rule",
    copyRuleTable(rows),
  ];
}

/** A row per expert of the kind, named after the kind and the expert. */
function segmentationRowsOf({
  name,
  pieces,
}: Readonly<{
  name: string;
  pieces: readonly PieceResult[];
}>): readonly SegmentationRow[] {
  const all = pieces.flatMap((piece) => piece.segmentation);
  const experts = [...new Set(all.map((each) => each.expert))];
  return experts.map((expert) => ({
    name: `${name} · ${expert}`,
    scores: all.filter((each) => each.expert === expert),
  }));
}

function alignmentTable(pieces: readonly PieceResult[]): string {
  const percent = (share: number) => `${(share * 100).toFixed(0)}%`;
  return [
    "Two tones of the chord labelled (its root, for a label shorter than a beat) sounding, as a share of the labels' time: as placed, and at best with the analysis moved a measure earlier or later.",
    "| Piece | Expert | As placed | Moved | Counted |",
    "|---|---|---|---|---|",
    ...pieces.flatMap((piece) =>
      piece.experts.map(
        (each) =>
          `| ${piece.name} | ${each.expert} | ${percent(each.alignment.fit)} | ${percent(each.alignment.shifted)} | ${isClearlyAligned(each.alignment) ? "yes" : "**no**"} |`,
      ),
    ),
  ].join("\n");
}

function misaligned(pieces: readonly PieceResult[]): readonly LeftOut[] {
  return pieces
    .filter((piece) => !isCounted(piece))
    .map((piece) => ({
      name: piece.name,
      reason: "an analysis does not clearly line up with the score",
    }));
}

function leftOutList(leftOut: readonly LeftOut[]): string {
  return leftOut.length === 0
    ? "None."
    : leftOut.map((each) => `- ${each.name}: ${each.reason}`).join("\n");
}
