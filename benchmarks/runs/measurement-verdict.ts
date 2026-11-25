/**
 * Writes the verdict file of a measurement of a change to the engine, as Markdown: the checks and their results,
 * how long the full run took, the headline figures, the label-free figures that changed, and the gains and losses
 * among the readings two experts share, full and core, weighed against the bar for keeping a change.
 */
import fs from "node:fs";
import path from "node:path";
import { verdictSection } from "../changes/change-verdict.ts";
import { headlineTable } from "../changes/headline-figures.ts";
import type { MeasuredLayer } from "../changes/layer-grounds.ts";
import type { StepResult } from "./measurement-steps.ts";
import { runTimeLine, runTimeWords } from "./run-time.ts";
import { summaryPiecesOf } from "./summary-piece.ts";

/** The files a measurement compares: the base's and the change's, core, full and label-free. */
export type MeasuredFiles = Readonly<
  Record<
    "core" | "full" | "labelFree",
    Readonly<{ before: string; after: string }>
  >
>;

export type Measurement = Readonly<{
  title: string;
  worksOn: MeasuredLayer;
  steps: readonly StepResult[];
  files: MeasuredFiles;
}>;

export function verdictMarkdown(measurement: Measurement): string {
  const { files, worksOn } = measurement;
  return [
    `# ${measurement.title}`,
    `## Checks\n\n${checksTable(measurement.steps)}`,
    runTimeSection(files.full),
    `## Figures, full Mozart\n\n${isRun(files.full) ? headlineTable(summaryOf(files.full.before).figures ?? {}, summaryOf(files.full.after).figures ?? {}) : "No full run."}`,
    labelFreeSection(measurement.steps),
    ...(["full", "core"] as const).map((set) =>
      isRun(files[set])
        ? verdictSection(
            `Shared readings, ${set}`,
            {
              before: runOf(files[set].before),
              after: runOf(files[set].after),
            },
            worksOn,
          )
        : `## Shared readings, ${set}\n\nNo ${set} run.`,
    ),
  ].join("\n\n");
}

function checksTable(steps: readonly StepResult[]): string {
  const rows = steps.map((step) => {
    const result =
      step.exit === "skipped"
        ? `skipped: ${step.note}`
        : `${step.exit === 0 ? "passed" : `**failed** (exit ${step.exit})`}${noteOf(step)}`;
    return `| ${step.name} | ${result} | ${step.seconds} | ${step.log === "" ? "–" : `\`${path.basename(step.log)}\``} |`;
  });
  return [
    "| Check | Result | Seconds | Log |",
    "|---|---|---|---|",
    ...rows,
  ].join("\n");
}

/** The lines of a log that say what a reader needs: the tests' tally and failures, the type errors, the rests-on result. */
function noteOf(step: StepResult): string {
  const lines = fs.readFileSync(step.log, "utf8").split("\n");
  const picked = lines.filter(
    (line) =>
      /^\s*(Test Files|Tests)\s/.test(line) ||
      /^\s*FAIL\s/.test(line) ||
      /error TS\d+/.test(line) ||
      /^(Found \d+ error|Which kinds rest on which)/.test(line),
  );
  const notes = [...new Set(picked.map((line) => line.trim()))].slice(0, 8);
  return notes.length === 0
    ? ""
    : `: ${notes.join("; ").replaceAll("|", "\\|")}`;
}

function runTimeSection(full: MeasuredFiles["full"]): string {
  if (!isRun(full)) return "## Run time, full\n\nNo full run.";
  const after = summaryOf(full.after).runTime;
  return `## Run time, full\n\n${after === undefined ? "" : `${runTimeLine(after)}\n\n`}${runTimeWords(summaryOf(full.before).runTime, after)}`;
}

/** The label-free figures that changed over all pieces; the whole comparison is in its log. */
function labelFreeSection(steps: readonly StepResult[]): string {
  const step = steps.find((each) => each.name === "label-free-compare");
  if (step === undefined || step.exit !== 0)
    return "## Label-free, all pieces\n\nNot compared.";
  const lines = fs.readFileSync(step.log, "utf8").split("\n");
  const changed = lines.filter((line) => /^\| (?!Section|---)/.test(line));
  const all = changed.filter((line) => line.includes("| All pieces |"));
  return [
    `## Label-free, all pieces\n\n${changed.length} figures changed in all (\`${path.basename(step.log)}\`).`,
    all.length === 0
      ? "None over all pieces."
      : [
          "| Section | Row | Figure | Before | After | Change |",
          "|---|---|---|---|---|---|",
          ...all,
        ].join("\n"),
  ].join("\n\n");
}

const isRun = (files: Readonly<{ before: string; after: string }>) =>
  fs.existsSync(files.before) && fs.existsSync(files.after);

const summaryOf = (file: string) => JSON.parse(fs.readFileSync(file, "utf8"));

const runOf = (file: string) => ({
  name: path.basename(file),
  pieces: summaryPiecesOf(summaryOf(file)),
});
