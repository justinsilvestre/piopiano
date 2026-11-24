/**
 * Runs the harmonic analysis engine on passages and reports the checks that need no expert analysis to compare against (see `harmonic-analysis-report.ts`).
 *
 * Usage: node scripts/harmonic-analysis-checks.ts [file[:measures] ...]
 * Each file holds score steps as JSON, either as an array or as an extraction with a `steps` field, such as those under `.cache/built-in-extractions`.
 * `:measures` keeps only that many measures from the start. Without arguments the script reads the opening of Clementi's Sonatina, Op. 36 No. 1.
 * Each report is printed and written to `.cache/harmonic-analysis-checks/<name>.md`, and the time the analysis took is printed after it.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { steps as clementiSteps } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatinaSteps.ts";
import { analyse } from "#state/harmonicAnalysis/engine/engine.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { checksReportOf } from "./harmonic-analysis-report.ts";
import { type Passage, passageFrom } from "./passage-from-spec.ts";

const OUTPUT = path.join(
  import.meta.dirname,
  "..",
  ".cache",
  "harmonic-analysis-checks",
);

function main(specs: readonly string[]): void {
  const passages =
    specs.length > 0
      ? specs.map(passageFrom)
      : [{ name: "clementi-op36-no1", steps: clementiSteps }];
  mkdirSync(OUTPUT, { recursive: true });
  for (const passage of passages) report(passage);
}

function report({ name, steps }: Passage): void {
  const observations = observe(steps);
  const started = performance.now();
  const snapshots = analyse(observations);
  const seconds = ((performance.now() - started) / 1000).toFixed(1);
  const text = checksReportOf(name, observations, snapshots);
  writeFileSync(path.join(OUTPUT, `${name}.md`), text);
  console.log(`${text}\nAnalysed in ${seconds} s.\n`);
}

main(process.argv.slice(2));
