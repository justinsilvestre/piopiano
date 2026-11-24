/**
 * Lists the doubly analysed pieces that suit testing the engine on music like what a piano learner loads:
 * the themes of the variation sets, and how much Mozart sonata and Chopin music has two independent analyses.
 */
import type { Pair, Piece } from "./analyst-pieces.ts";
import { share } from "./analyst-report.ts";
import { pairTotalsOf } from "./analyst-totals.ts";

export function candidatesSection(pieces: readonly Piece[]): string {
  const themes = pieces.filter((piece) => piece.name.startsWith("Variations"));
  return [
    "## Candidates for a core set",
    "### Themes of the variation sets",
    "Agreement over the theme's measures only, from the counted pair.",
    [
      "| Piece | Time signature | Theme | Key | Root | Chord |",
      "|---|---|---|---|---|---|",
      ...themes.map(themeRow),
    ].join("\n"),
    "### Mozart sonata movements and Chopin with two independent analyses",
    [
      measuresLine(
        "Mozart sonata movements",
        pieces,
        /Mozart.*Piano_Sonatas|Piano_Sonatas\/Mozart/,
      ),
      measuresLine("Chopin", pieces, /Chopin/),
    ].join("\n"),
  ].join("\n\n");
}

function themeRow(piece: Piece): string {
  const pair = piece.pairs.find(isCounted);
  const end = piece.themeEnd;
  const theme =
    end === undefined ? "not marked" : `m1–${end} (${end} measures)`;
  if (pair === undefined || end === undefined)
    return `| ${piece.name} | ${piece.timeSignature} | ${theme} | | | |`;
  const totals = pairTotalsOf(pair.spans.filter((span) => span.measure <= end));
  return `| ${piece.name} | ${piece.timeSignature} | ${theme} | ${share(totals.key, totals.time)} | ${share(totals.root, totals.time)} | ${share(totals.chord, totals.time)} |`;
}

function measuresLine(
  title: string,
  pieces: readonly Piece[],
  pattern: RegExp,
): string {
  const counted = pieces.filter(
    (piece) => pattern.test(piece.name) && piece.pairs.some(isCounted),
  );
  const measures = counted.reduce((sum, piece) => sum + piece.measures, 0);
  return `- ${title}: ${counted.length} pieces with a counted pair, ${measures} measures in all.`;
}

const isCounted = (pair: Pair) => pair.misalignment === undefined;
