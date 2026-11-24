/** Writes as Markdown how the chord time where the experts agree and the engine never offers their chord divides in two. */
import { share, wholeNotes } from "../runs/figure-format.ts";
import {
  type NeverOfferedSplit,
  type SplitPart,
  summedSplits,
} from "./never-offered-split.ts";

export const NEVER_OFFERED_SPLIT_EXPLANATION =
  "A diagnostic, not credit: the engine's exact timing stays the score, and this table changes no figure above it. The chord time never offered (the stretches where the experts name a chord, or the one expert does, and the engine offers it neither at the time nor in hindsight) divides in two. In the first part the stretch lies within a beat (the time signature's beat there) of where the experts' label starts or ends, and the engine offers the experts' chord, at the time or in hindsight, within a beat of the stretch, inside the label or next to it: the chord is there, only a little early or late. In the second part the engine has a different chord altogether. Each part gives its places (a place counts in the first part only when all its time does) and its whole notes; the last column is the share of the never-offered whole notes in the first part.";

/** A row per group, and a row for all of them where there are several. */
export function neverOfferedSplitTable(
  rows: readonly Readonly<{ name: string; split: NeverOfferedSplit }>[],
): string {
  const all =
    rows.length > 1
      ? [{ name: "All", split: summedSplits(rows.map((row) => row.split)) }]
      : [];
  return [
    "| | Whole notes never offered | Chord offered nearby: places / whole notes | A different chord altogether: places / whole notes | Share of never-offered whole notes with the chord offered nearby |",
    "|---|---|---|---|---|",
    ...[...rows, ...all].map(({ name, split }) => {
      const { nearby, elsewhere } = split;
      const total = nearby.time + elsewhere.time;
      return `| ${name} | ${wholeNotes(total)} | ${partCells(nearby)} | ${partCells(elsewhere)} | ${share(nearby.time, total)} |`;
    }),
  ].join("\n");
}

const partCells = ({ places, time }: SplitPart) =>
  `${places} / ${wholeNotes(time)}`;
