/** Writes one piece's report: its analyses, the pairs compared or left out, and how settled each measure is between the experts. */
import type { Pair, Piece } from "./analyst-pieces.ts";
import {
  agreementTable,
  disagreementTable,
  stabilityTable,
} from "./analyst-report.ts";
import { stabilityByMeasure } from "./analyst-totals.ts";

export function pieceReport(piece: Piece): string {
  const counted = piece.pairs.filter((pair) => pair.misalignment === undefined);
  const rows = piece.pairs.map((pair) => ({
    name: `${pair.files.join(" – ")} (${pair.kind})`,
    pairs: 1,
    totals: pair.totals,
  }));
  return [
    `# ${piece.name}`,
    `Last measure m${piece.measures}, time signature ${piece.timeSignature || "not given"}${piece.themeEnd === undefined ? "" : `, theme to m${piece.themeEnd}`}.`,
    "## Analyses",
    [
      "| File | Origin | Analyst |",
      "|---|---|---|",
      ...piece.sources.map(
        (source) =>
          `| ${source.file} | ${source.origin} | ${source.analyst.replaceAll("|", "/") || "not named"} |`,
      ),
    ].join("\n"),
    "## Pairs left out",
    piece.leftOut.length === 0
      ? "None."
      : piece.leftOut
          .map((each) => `- ${each.files.join(" and ")}: ${each.reason}`)
          .join("\n"),
    "## Pairs compared",
    rows.length === 0 ? "None." : agreementTable(rows),
    rows.length === 0 ? "" : disagreementTable(rows),
    misalignmentNotes(piece.pairs),
    "## Agreement by measure",
    counted.length === 0
      ? "No pair counted."
      : `Over ${counted.length === 1 ? "the one pair" : `all ${counted.length} pairs`} counted, the share of each measure's time on which the experts agree.\n\n${stabilityTable(stabilityByMeasure(counted.flatMap((pair) => pair.spans)))}`,
    "",
  ].join("\n\n");
}

function misalignmentNotes(pairs: readonly Pair[]): string {
  const notes = pairs
    .filter((pair) => pair.misalignment !== undefined)
    .map(
      (pair) =>
        `- Not counted, probably misaligned: ${pair.files.join(" and ")}: ${pair.misalignment}${pair.shift ?? ""}.`,
    );
  return notes.join("\n");
}
