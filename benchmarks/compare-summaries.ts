/**
 * Prints how the figures of two runs of `bench:analysis` differ, as a Markdown table in the summary's own order, for judging a change to the engine.
 *
 * Usage: node benchmarks/compare-summaries.ts <summary.json before> <summary.json after> [--changed]
 *
 * `--changed` leaves out the figures that are the same in both runs.
 */
import fs from "node:fs";
import { comparisonTable } from "./changes/summary-comparison.ts";
import type { SummaryFigures } from "./runs/summary-figures.ts";

const args = process.argv.slice(2);
const [before, after] = args.filter((arg) => !arg.startsWith("--"));
if (before === undefined || after === undefined)
  throw new Error(
    "Give the summary.json of the run before and of the run after.",
  );
const figuresIn = (file: string): SummaryFigures =>
  JSON.parse(fs.readFileSync(file, "utf8")).figures ?? {};
console.log(
  comparisonTable(
    figuresIn(before),
    figuresIn(after),
    args.includes("--changed"),
  ),
);
