/**
 * Guards which kinds of hypothesis the engine rests on which, so that a change to it is noticed and committed with the change that causes it.
 * The table is the union of the pieces' tables in a `summary.json` of `bench:analysis`, and is compared with the one saved in `rests-on-table.json`.
 *
 * Usage: node benchmarks/check-rests-on.ts [check|record] [summary.json]
 * The summary is the runner's latest, in `.cache/harmonic-analysis-agreement/`, unless one is given; either must be of the set the saved table was recorded from (core).
 * `check`, the default, prints the kinds that gained or lost a ground and fails on any difference.
 * `record` saves the summary's table in place of the saved one.
 */
import fs from "node:fs";
import path from "node:path";
import { mergedRestsOn } from "./changes/layer-grounds.ts";
import type { RestsOnTable } from "./changes/rests-on.ts";
import {
  restsOnChangeLines,
  restsOnChangesOf,
} from "./changes/rests-on-changes.ts";
import { type SummaryPiece, summaryPiecesOf } from "./runs/summary-piece.ts";

const ROOT = path.join(import.meta.dirname, "..");
const SAVED = path.join(ROOT, "benchmarks", "rests-on-table.json");
const LATEST = path.join(
  ROOT,
  ".cache",
  "harmonic-analysis-agreement",
  "summary.json",
);
const SET = "core";
const MODES = ["check", "record"];

type Saved = Readonly<{ set: string; table: RestsOnTable }>;

function main([mode = "check", file = LATEST]: readonly string[]): void {
  const table = MODES.includes(mode)
    ? tableOf(file)
    : `Unknown mode "${mode}".`;
  if (typeof table === "string") failed(table);
  else if (mode === "record") recorded(table);
  else checked(table);
}

/** The summary's merged table, or why it has none to compare. */
function tableOf(file: string): RestsOnTable | string {
  const summary: { set?: string; pieces?: readonly SummaryPiece[] } =
    JSON.parse(fs.readFileSync(file, "utf8"));
  if (summary.set !== SET)
    return `${file} is of the set "${summary.set}"; the table is kept for "${SET}".`;
  const tables = summaryPiecesOf(summary).flatMap((each) =>
    each.restsOn === undefined ? [] : [each.restsOn],
  );
  return tables.length === 0
    ? `${file} holds no restsOn tables.`
    : mergedRestsOn(tables);
}

function recorded(table: RestsOnTable): void {
  fs.writeFileSync(SAVED, savedText({ set: SET, table }));
  console.log(`Recorded the table in ${path.relative(ROOT, SAVED)}.`);
}

/** The saved table as JSON with one kind to a line, as the formatter writes it. */
function savedText({ set, table }: Saved): string {
  const kinds = Object.entries(table).map(
    ([kind, grounds]) =>
      `    ${JSON.stringify(kind)}: ${JSON.stringify(grounds).replaceAll(",", ", ")}`,
  );
  return `{\n  "set": ${JSON.stringify(set)},\n  "table": {\n${kinds.join(",\n")}\n  }\n}\n`;
}

function checked(table: RestsOnTable): void {
  const saved: Saved = JSON.parse(fs.readFileSync(SAVED, "utf8"));
  const lines = restsOnChangeLines(restsOnChangesOf(saved.table, table));
  if (lines.length === 0) {
    console.log("Which kinds rest on which is as recorded.");
    return;
  }
  failed(
    [
      "Which kinds rest on which differs from the recorded table:",
      ...lines.map((each) => `  ${each}`),
      "Record the table again with `record` once the change is meant, and commit it with the change.",
    ].join("\n"),
  );
}

function failed(message: string): void {
  console.error(message);
  process.exitCode = 1;
}

main(process.argv.slice(2));
