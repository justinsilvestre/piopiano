/** Writes as a Markdown table how the figures of two summaries differ, in the summary's own order. */
import type { SummaryFigures } from "../runs/summary-figures.ts";

type Value = number | null | undefined;

/** Every figure of either summary, in the order the first gives them and then the second's own, before and after; only those that changed when asked. */
export function comparisonTable(
  before: SummaryFigures,
  after: SummaryFigures,
  isChangedOnly: boolean,
): string {
  const rows = keysOf(before, after).flatMap((section) =>
    keysOf(before[section] ?? {}, after[section] ?? {}).flatMap((row) => {
      const was = before[section]?.[row] ?? {};
      const is = after[section]?.[row] ?? {};
      return keysOf(was, is).flatMap((figure) =>
        isChangedOnly && was[figure] === is[figure]
          ? []
          : [lineOf([section, row, figure], was[figure], is[figure])],
      );
    }),
  );
  return [
    "| Section | Row | Figure | Before | After | Change |",
    "|---|---|---|---|---|---|",
    ...rows,
  ].join("\n");
}

const keysOf = (one: object, other: object) => [
  ...new Set([...Object.keys(one), ...Object.keys(other)]),
];

function lineOf(names: readonly string[], was: Value, is: Value): string {
  const change =
    typeof was === "number" && typeof is === "number"
      ? signed(Number((is - was).toFixed(2)))
      : "–";
  return `| ${[...names, written(was), written(is), change].join(" | ")} |`;
}

const written = (value: Value) =>
  value === null || value === undefined ? "–" : String(value);

const signed = (change: number) => (change > 0 ? `+${change}` : String(change));
