/**
 * Prints, as Markdown, how two runs of `bench:analysis` differ place by place, for judging a change to the engine:
 * each of the experts' keys, chords and cadences whose standing changed, by class, with where each loss arose.
 *
 * Usage: node benchmarks/compare-places.ts <summary.json before> <summary.json after> [--permitted file.json] [--commit hash]
 *
 * `--permitted` names a JSON list of losses accepted earlier (see `permitted-losses.ts`), and the report says where each stands in the after run.
 * `--commit` names the commit of the after run, written into the new losses the report offers for that list.
 */
import fs from "node:fs";
import path from "node:path";
import type { PermittedLoss } from "./permitted-losses.ts";
import { placeChangesReport } from "./place-changes-report.ts";
import { type Run, summaryPiecesOf } from "./summary-piece.ts";

const args = process.argv.slice(2);
const flagValue = (flag: string) => {
  const at = args.indexOf(flag);
  return at < 0 ? undefined : args[at + 1];
};
const values = new Set([flagValue("--permitted"), flagValue("--commit")]);
const [before, after] = args.filter(
  (arg) => !arg.startsWith("--") && !values.has(arg),
);
if (before === undefined || after === undefined)
  throw new Error(
    "Give the summary.json of the run before and of the run after.",
  );
const runOf = (file: string): Run => ({
  name: path.basename(file),
  pieces: summaryPiecesOf(JSON.parse(fs.readFileSync(file, "utf8"))),
});
const permitted = flagValue("--permitted");
console.log(
  placeChangesReport(runOf(before), runOf(after), {
    permitted:
      permitted === undefined
        ? undefined
        : (JSON.parse(fs.readFileSync(permitted, "utf8")) as PermittedLoss[]),
    lostIn: flagValue("--commit") ?? "",
  }),
);
