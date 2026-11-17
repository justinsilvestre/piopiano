/**
 * The rows that show an expert's analysis of a prepared passage beside the readings: a row of the expert's chords, as Roman numerals,
 * and a row of keys. They show the whole passage at once, since the expert wrote them knowing all of it.
 */
import type {
  ExpertLabel,
  ExpertReading,
} from "#state/harmonicAnalysis/analysis.ts";

export type ExpertRow = Readonly<{
  /** The row's name, such as "DCML: chords". */
  name: string;
  expert: string;
  kind: "Chords" | "Key";
  bars: readonly ExpertBar[];
}>;

/** A bar of an expert's row: its label, the first of the expert's labels it covers, and its stretch, in whole notes. */
export type ExpertBar = Readonly<{
  label: string;
  first: ExpertLabel;
  start: number;
  end: number;
}>;

/** The expert's chords row and key row. */
export function expertRowsOf(expert: ExpertReading): readonly ExpertRow[] {
  return [
    {
      name: `${expert.name}: chords`,
      expert: expert.name,
      kind: "Chords",
      bars: expert.labels.map((each) => ({
        label: each.numeral,
        first: each,
        start: each.start,
        end: each.end,
      })),
    },
    {
      name: `${expert.name}: key`,
      expert: expert.name,
      kind: "Key",
      bars: keyBarsOf(expert.labels),
    },
  ];
}

function keyBarsOf(labels: readonly ExpertLabel[]): readonly ExpertBar[] {
  const bars: ExpertBar[] = [];
  for (const each of labels) {
    const last = bars.at(-1);
    if (last?.label === each.key)
      bars[bars.length - 1] = { ...last, end: each.end };
    else
      bars.push({
        label: each.key,
        first: each,
        start: each.start,
        end: each.end,
      });
  }
  return bars;
}
