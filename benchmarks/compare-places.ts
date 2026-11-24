/**
 * Prints, as Markdown, how two runs of `bench:analysis` differ place by place, for judging a change to the engine:
 * each of the experts' keys, chords and cadences whose standing changed, by class, with where each loss arose.
 *
 * Usage: node benchmarks/compare-places.ts <summary.json before> <summary.json after> [--works-on Key|Chord|Cadence] [--permitted file.json] [--commit hash]
 *
 * `--works-on` names the layer the change works on: keys, chords (with the bass), or cadences (with phrases and cadenced groups).
 * A cadence stands on its own content, so a change to phrases can make it less likely but cannot leave it unnamed.
 * Losses in that layer are counted apart, each to be traced to the rule that lost it, and only losses in another layer are offered for the list of permitted losses.
 *
 * `--permitted` names a JSON list of losses accepted earlier (see `permitted-losses.ts`), and the report says where each stands in the after run.
 * `--commit` names the commit of the after run, written into the new losses the report offers for that list.
 */
import fs from "node:fs";
import path from "node:path";
import type { PermittedLoss } from "./changes/permitted-losses.ts";
import { placeChangesReport } from "./changes/place-changes-report.ts";
import { type Run, summaryPiecesOf } from "./runs/summary-piece.ts";

const args = process.argv.slice(2);
const flagValue = (flag: string) => {
  const at = args.indexOf(flag);
  return at < 0 ? undefined : args[at + 1];
};
const values = new Set([
  flagValue("--permitted"),
  flagValue("--commit"),
  flagValue("--works-on"),
]);
const LAYERS = ["Key", "Chord", "Cadence"] as const;
const worksOn = LAYERS.find((each) => each === flagValue("--works-on"));
if (flagValue("--works-on") !== undefined && worksOn === undefined)
  throw new Error(`--works-on takes one of ${LAYERS.join(", ")}.`);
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
    worksOn,
  }),
);
