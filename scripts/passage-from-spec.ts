/** Reads passages of score steps from JSON files for the scripts that run the harmonic analysis engine. */
import { readFileSync } from "node:fs";
import path from "node:path";
import type { Step } from "#state/score/step.ts";
import { extractedSteps } from "./extracted-score.ts";

export type Passage = Readonly<{ name: string; steps: readonly Step[] }>;

/**
 * Reads the steps a `file[:measures]` argument names, up to the first repeat and to the number of measures given.
 * The file holds steps either as an array or as an extraction with a `steps` field.
 */
export function passageFrom(spec: string): Passage {
  const [, file = spec, limit] = /^(.*?)(?::(\d+))?$/.exec(spec) ?? [];
  const all = stepsIn(file);
  const repeat = all.findIndex(
    (step, index) =>
      index > 0 && step.measureNumber < (all[index - 1]?.measureNumber ?? 0),
  );
  const measures = limit === undefined ? Infinity : Number(limit);
  const steps = all
    .slice(0, repeat < 0 ? all.length : repeat)
    .filter((step) => step.measureIndex < measures)
    .map((step, index) => ({ ...step, index }));
  return { name: path.basename(file).replace(/\.json$/, ""), steps };
}

/** The steps the file holds, refusing a file whose steps are not in the shape the app reads today. */
function stepsIn(file: string): readonly Step[] {
  const parsed: unknown = JSON.parse(readFileSync(file, "utf8"));
  const listed = Array.isArray(parsed)
    ? parsed
    : (parsed as { steps: unknown }).steps;
  const read = extractedSteps().safeParse(listed);
  if (!read.success)
    throw new Error(
      `${file} does not hold steps in the shape the app reads today; extract its score again.`,
    );
  return read.data;
}
