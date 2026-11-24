/** Writes how far experts agree with each other as Markdown tables. */
import type { Disagreement } from "./analyst-comparison.ts";
import type { MeasureStability, PairTotals } from "./analyst-totals.ts";

/** One row of an agreement table: what it is about, how many pairs it covers, and their totals. */
export type AgreementRow = Readonly<{
  name: string;
  pairs: number;
  totals: PairTotals;
}>;

const DISAGREEMENTS: readonly (readonly [Disagreement, string])[] = [
  ["KeyOnly", "Same chord, other key"],
  ["Subdivision", "One divides, one holds"],
  ["CadentialSixFour", "Cadential six-four"],
  ["Other", "Other root or quality"],
];

/** Each row's shares of time agreeing on key, root, root and quality, the same counting the cadential six-four as agreeing, and inversion. */
export function agreementTable(rows: readonly AgreementRow[]): string {
  return [
    "| | Pairs | Whole notes compared | Key | Root | Chord | Chord, six-four agreeing | Inversion |",
    "|---|---|---|---|---|---|---|---|",
    ...rows.map(
      ({ name, pairs, totals }) =>
        `| ${name} | ${pairs} | ${totals.time.toFixed(0)} | ${share(totals.key, totals.time)} | ${share(totals.root, totals.time)} | ${share(totals.chord, totals.time)} | ${share(totals.chordWithSixFour, totals.time)} | ${share(totals.inversion, totals.inversionOf)} |`,
    ),
  ].join("\n");
}

/** Each row's time of disagreement, sorted by kind, as shares of all the time compared. */
export function disagreementTable(rows: readonly AgreementRow[]): string {
  return [
    `| | Disagreeing | ${DISAGREEMENTS.map(([, title]) => title).join(" | ")} |`,
    `|---|---|${DISAGREEMENTS.map(() => "---").join("|")}|`,
    ...rows.map(({ name, totals }) => {
      const kinds = DISAGREEMENTS.map(([kind]) => totals.disagreements[kind]);
      const all = kinds.reduce((sum, each) => sum + each, 0);
      return `| ${name} | ${share(all, totals.time)} | ${kinds.map((each) => share(each, totals.time)).join(" | ")} |`;
    }),
  ].join("\n");
}

/** Measure by measure, the share of the time compared on which the experts agree on the key and on the chord. */
export function stabilityTable(measures: readonly MeasureStability[]): string {
  return [
    "| Measure | Key | Chord |",
    "|---|---|---|",
    ...measures.map(
      (each) =>
        `| m${each.measure} | ${share(each.key, each.time)} | ${share(each.chord, each.time)} |`,
    ),
  ].join("\n");
}

/** A share in percent, or a dash where nothing was compared. */
export function share(part: number, whole: number): string {
  return whole <= 0 ? "–" : `${((part / whole) * 100).toFixed(1)}%`;
}
