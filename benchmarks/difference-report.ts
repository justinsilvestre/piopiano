/** Writes as Markdown whether the engine offers both experts' readings, one, or neither, where the experts differ. */
import type { Differences, DifferenceTally } from "./expert-differences.ts";

/** One line of the table: what it is about, and its differences, or nothing where there are none to show. */
type DifferenceRow = Readonly<{
  name: string;
  differences: Differences | undefined;
}>;

/** Says in sentences what the table's figures are. */
export const DIFFERENCE_EXPLANATION =
  "Where the two experts name a different key, or a different chord by root and triad quality (a cadential six-four written as I or as V counts as the same chord), this table gives that time in whole notes, and the shares of it during which the engine offers both experts' readings among its live hypotheses, one of them, or neither. Figures at the time come from the snapshot at the last event that begins within each stretch; hindsight figures from the passage's last snapshot.";

export function differenceTable(rows: readonly DifferenceRow[]): string {
  return [
    "| | Keys differ (whole notes) | Offered at the time: both / one / neither | Offered in hindsight: both / one / neither | Chords differ (whole notes) | Offered at the time: both / one / neither | Offered in hindsight: both / one / neither |",
    "|---|---|---|---|---|---|---|",
    ...rows.map(
      ({ name, differences }) => `| ${name} | ${cellsOf(differences)} |`,
    ),
  ].join("\n");
}

function cellsOf(differences: Differences | undefined): string {
  if (differences === undefined) return " | | | | | ";
  const { hindsight, atTheTime } = differences;
  return [
    hindsight.key.time.toFixed(1),
    shares(atTheTime.key),
    shares(hindsight.key),
    hindsight.chord.time.toFixed(1),
    shares(atTheTime.chord),
    shares(hindsight.chord),
  ].join(" | ");
}

function shares(tally: DifferenceTally): string {
  if (tally.time === 0) return "–";
  return [tally.both, tally.one, tally.neither]
    .map((part) => `${((part / tally.time) * 100).toFixed(1)}%`)
    .join(" / ");
}
