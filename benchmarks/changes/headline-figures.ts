/**
 * The figures every report on a change to the engine gives for the full set's Mozart sonata movements, before and after,
 * as a Markdown table: the three chord figures, the chord time not offered in hindsight, the never-offered split,
 * the chord time dropped, the chords offered per moment, and the shared PACs preferred.
 */
import type { SummaryFigures } from "../runs/summary-figures.ts";

type Headline = Readonly<{
  name: string;
  section: string;
  row: string;
  figure: string;
  /** Whether the figure is given as 100 less the summary's share. */
  isComplement?: boolean;
}>;

const KIND = "Mozart sonata movements";
const AGREE = "By kind › Where the experts agree";
const DIFFER = "By kind › Where the experts differ";
const AGAINST =
  "By kind › The preferred reading, one of those offered, against each expert";
const OFFERS =
  "By kind › Is the experts' reading among those the engine offers?";
const NEVER =
  "By kind › Where the experts agree, the chord time never offered, by whether their chord is offered nearby";
const PARTS =
  "By kind › Where the experts agree, the places where the engine parts from their reading";
const CADENCES = "Cadences › At the experts' cadences";

export const HEADLINES = [
  {
    name: "Preferred where the experts agree (%)",
    section: AGREE,
    row: `${KIND} · Chord`,
    figure: "Preferred in hindsight",
  },
  ...(["both", "one", "neither"] as const).map((count) => ({
    name: `Where they differ, offered: ${count} (%)`,
    section: DIFFER,
    row: KIND,
    figure: `Offered in hindsight: ${count} (2)`,
  })),
  ...(["DCML", "DT"] as const).flatMap((expert) =>
    (["Chord", "Inversion"] as const).map((figure) => ({
      name: `Preferred ${figure.toLowerCase()} against ${expert} (%)`,
      section: AGAINST,
      row: `${KIND} · ${expert}`,
      figure,
    })),
  ),
  {
    name: "Not offered in hindsight where the experts agree (%)",
    section: AGREE,
    row: `${KIND} · Chord`,
    figure: "Offered in hindsight",
    isComplement: true,
  },
  ...(["DCML", "DT"] as const).map((expert) => ({
    name: `Not offered in hindsight against ${expert} (%)`,
    section: OFFERS,
    row: `${KIND} · ${expert}`,
    figure: "Chord offered (hindsight)",
    isComplement: true,
  })),
  ...[
    "Whole notes never offered",
    "Chord offered nearby: places",
    "Chord offered nearby: whole notes",
    "A different chord altogether: places",
    "A different chord altogether: whole notes",
  ].map((figure) => ({
    name: `Never offered: ${figure.toLowerCase()}`,
    section: NEVER,
    row: KIND,
    figure,
  })),
  ...["Places", "Whole notes in it"].map((figure) => ({
    name: `Dropped: ${figure.toLowerCase()}`,
    section: PARTS,
    row: `${KIND} · Chord · Dropped`,
    figure,
  })),
  ...(["DCML", "DT"] as const).map((expert) => ({
    name: `Chords per moment in hindsight, ${expert}'s labels`,
    section: OFFERS,
    row: `${KIND} · ${expert}`,
    figure: "Chords offered per moment (hindsight)",
  })),
  {
    name: "Shared PACs preferred in hindsight",
    section: CADENCES,
    row: `${KIND} · both experts · PAC`,
    figure: "Preferred in hindsight",
  },
] as const satisfies readonly Headline[];

export function headlineTable(
  before: SummaryFigures,
  after: SummaryFigures,
): string {
  const rows = HEADLINES.map((headline) => {
    const was = headlineValueOf(before, headline);
    const is = headlineValueOf(after, headline);
    const change =
      was === undefined || is === undefined
        ? "–"
        : signed(Number((is - was).toFixed(2)));
    return `| ${headline.name} | ${written(was)} | ${written(is)} | ${change} |`;
  });
  return [
    "| Figure | Before | After | Change |",
    "|---|---|---|---|",
    ...rows,
  ].join("\n");
}

function headlineValueOf(
  figures: SummaryFigures,
  headline: Headline,
): number | undefined {
  const value = figures[headline.section]?.[headline.row]?.[headline.figure];
  if (typeof value !== "number") return undefined;
  return "isComplement" in headline && headline.isComplement
    ? Number((100 - value).toFixed(2))
    : value;
}

const written = (value: number | undefined) =>
  value === undefined ? "–" : String(value);

const signed = (change: number) => (change > 0 ? `+${change}` : String(change));
