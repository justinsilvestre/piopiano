/**
 * Measures how far expert analysts agree with each other on the same piece, as the ceiling for the engine's agreement with any one of them,
 * and how settled each measure's analysis is between them.
 *
 * Usage: node benchmarks/run-analyst-agreement.ts <corpus folder>
 *
 * The corpus folder is the When in Rome `Corpus` folder. Every piece folder holding two or more of `analysis.txt`, `analysis_B.txt`,
 * `analysis_DT.txt`, `analysis_DCML.txt`, and `analysis_BPS.txt` is read; automatic analyses are left out. Pairs that are not independent
 * (see `analysis-sources.ts`) are listed and left out, and pairs that look misaligned (see `analyst-misalignment.ts`) are listed and not counted.
 * Each counted pair is compared span by span (see `analyst-comparison.ts`). One report per piece, `summary.md`, and `summary.json` are written to
 * `.cache/analyst-agreement/`.
 */
import fs from "node:fs";
import path from "node:path";
import { candidatesSection } from "./analysts/analyst-candidates.ts";
import { pieceReport } from "./analysts/analyst-piece-report.ts";
import { type Pair, type Piece, readPiece } from "./analysts/analyst-pieces.ts";
import {
  agreementTable,
  disagreementTable,
} from "./analysts/analyst-report.ts";
import { summedPairTotals } from "./analysts/analyst-totals.ts";

const outputFolder = path.join(
  import.meta.dirname,
  "..",
  ".cache",
  "analyst-agreement",
);

function main(corpus: string | undefined) {
  if (corpus === undefined)
    throw new Error("Give the When in Rome Corpus folder as the argument.");
  const pieces = pieceFoldersOf(corpus).map((folder) =>
    readPiece(corpus, folder),
  );
  fs.rmSync(outputFolder, { recursive: true, force: true });
  fs.mkdirSync(outputFolder, { recursive: true });
  for (const piece of pieces)
    fs.writeFileSync(
      path.join(outputFolder, `${piece.fileName}.md`),
      pieceReport(piece),
    );
  const summary = summaryOf(pieces);
  fs.writeFileSync(path.join(outputFolder, "summary.md"), summary);
  fs.writeFileSync(
    path.join(outputFolder, "summary.json"),
    `${JSON.stringify(jsonOf(pieces), rounded, 1)}\n`,
  );
  console.log(summary);
}

function pieceFoldersOf(folder: string): string[] {
  const entries = fs.readdirSync(folder, { withFileTypes: true });
  const analyses = entries.filter(
    (entry) => entry.isFile() && /^analysis(_[A-Z]+)?\.txt$/.test(entry.name),
  );
  const below = entries
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) => pieceFoldersOf(path.join(folder, entry.name)));
  return [...(analyses.length > 1 ? [folder] : []), ...below].sort();
}

function summaryOf(pieces: readonly Piece[]): string {
  const counted = pieces.flatMap((piece) => piece.pairs.filter(isCounted));
  const kinds = [...new Set(counted.map((pair) => pair.kind))].sort();
  const rowOf = (name: string, pairs: readonly Pair[]) => ({
    name,
    pairs: pairs.length,
    totals: summedPairTotals(pairs.map((pair) => pair.totals)),
  });
  const byKind = [
    ...kinds.map((kind) =>
      rowOf(
        kind,
        counted.filter((pair) => pair.kind === kind),
      ),
    ),
    rowOf("**Total**", counted),
  ];
  const byRepertoire = REPERTOIRES.map(([title, pattern]) =>
    rowOf(
      title,
      pieces
        .filter((piece) => pattern.test(piece.name))
        .flatMap((piece) => piece.pairs.filter(isCounted)),
    ),
  );
  const byPiece = pieces
    .filter((piece) => piece.pairs.some(isCounted))
    .map((piece) => rowOf(piece.name, piece.pairs.filter(isCounted)));
  return [
    "# Agreement between expert analysts",
    "Each pair of independent analyses of one piece is laid on one timeline from its measures, beats, and time signatures, cut at every label boundary of either, and compared span by span. Shares are of the time compared, where both analyses have a label whose chord can be read. Key: same tonic and mode. Root: same root. Chord: same root and triad quality, a seventh chord agreeing with its triad. Chord, six-four agreeing: the same, with a tonic six-four against the dominant on its bass counted as agreeing. Inversion: same chord member in the bass, out of the time where both figures settle it.",
    "## By pair of sources",
    agreementTable(byKind),
    "## By repertoire",
    agreementTable(byRepertoire),
    disagreementTable(byRepertoire),
    "## Where they disagree",
    "Shares of the time compared. Same chord, other key: the same root and quality in different keys. One divides, one holds: one analyst holds a chord through a span the other divides, naming the held chord within it. Cadential six-four: a tonic six-four against the dominant on its bass. Other root or quality: anything else.",
    disagreementTable(byKind),
    "## Pairs left out",
    leftOutList(pieces),
    "## Pairs taken to be misaligned, not counted",
    misalignedList(pieces),
    "## By piece",
    agreementTable(byPiece),
    disagreementTable(byPiece),
    candidatesSection(pieces),
    "",
  ].join("\n\n");
}

function leftOutList(pieces: readonly Piece[]): string {
  const lines = pieces.flatMap((piece) =>
    piece.leftOut.map(
      (each) => `- ${piece.name}: ${each.files.join(" and ")}: ${each.reason}`,
    ),
  );
  return lines.length === 0 ? "None." : lines.join("\n");
}

function misalignedList(pieces: readonly Piece[]): string {
  const lines = pieces.flatMap((piece) =>
    piece.pairs
      .filter((pair) => !isCounted(pair))
      .map(
        (pair) =>
          `- ${piece.name}: ${pair.files.join(" and ")} (${pair.kind}): ${pair.misalignment}${pair.shift ?? ""}`,
      ),
  );
  return lines.length === 0 ? "None." : lines.join("\n");
}

function jsonOf(pieces: readonly Piece[]) {
  return pieces.map((piece) => ({
    piece: piece.name,
    measures: piece.measures,
    sources: piece.sources,
    leftOut: piece.leftOut,
    pairs: piece.pairs.map(({ files, kind, totals, misalignment }) => ({
      files,
      kind,
      totals,
      misalignment,
    })),
  }));
}

const REPERTOIRES: readonly (readonly [string, RegExp])[] = [
  ["Variation sets (Mozart, Beethoven)", /^Variations/],
  ["Mozart sonatas", /Mozart.*Piano_Sonatas|Piano_Sonatas\/Mozart/],
  ["Beethoven sonatas", /Piano_Sonatas\/Beethoven/],
  ["Chopin", /Chopin/],
];

const isCounted = (pair: Pair) => pair.misalignment === undefined;

/** Rounds times in whole notes, so that the JSON does not change with the order in which they were added. */
function rounded(_key: string, value: unknown): unknown {
  return typeof value === "number" ? Number(value.toFixed(6)) : value;
}

main(process.argv[2]);
