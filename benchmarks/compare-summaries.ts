/**
 * Prints how the figures of two runs of `bench:analysis` differ, as a Markdown table in the summary's own order, for judging a change to the engine.
 *
 * Usage: node benchmarks/compare-summaries.ts <summary.json before> <summary.json after> [--changed]
 *
 * `--changed` leaves out the figures that are the same in both runs.
 * The yield of the chords offered behind others, by relation, follows in full in either case.
 * Below the tables, a paragraph compares how long the two runs took, where both summaries record it.
 */
import fs from "node:fs";
import { comparisonTable, sectionTable } from "./changes/summary-comparison.ts";
import { COPY_RELATION_SECTION } from "./readings/copy-yield-report.ts";
import { type RunTime, runTimeWords } from "./runs/run-time.ts";
import type { SummaryFigures } from "./runs/summary-figures.ts";

const args = process.argv.slice(2);
const [before, after] = args.filter((arg) => !arg.startsWith("--"));
if (before === undefined || after === undefined)
  throw new Error(
    "Give the summary.json of the run before and of the run after.",
  );
type Summary = Readonly<{ figures?: SummaryFigures; runTime?: RunTime }>;
const summaryIn = (file: string): Summary =>
  JSON.parse(fs.readFileSync(file, "utf8"));
const [was, is] = [summaryIn(before), summaryIn(after)];
console.log(
  comparisonTable(
    was.figures ?? {},
    is.figures ?? {},
    args.includes("--changed"),
  ),
);
console.log(
  `\nChords offered behind others, by relation:\n\n${sectionTable(was.figures ?? {}, is.figures ?? {}, COPY_RELATION_SECTION)}`,
);
if (was.runTime !== undefined || is.runTime !== undefined)
  console.log(`\n${runTimeWords(was.runTime, is.runTime)}`);
