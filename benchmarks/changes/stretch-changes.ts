/**
 * Where the experts' key or chord stands differently in two runs: the parting places of both runs laid over each other in time,
 * each stretch whose parting differs, joined into places where neighbours change the same way.
 * Time a run's parting places do not cover is time it prefers the experts' reading.
 */
import type { Parting } from "../readings/agreed-partings.ts";
import {
  type MeasureTable,
  whereInTable,
} from "../references/measure-table.ts";
import type { SummaryPart, SummaryPlace } from "../runs/summary-piece.ts";
import { type Change, changeOf } from "./reading-change.ts";

/** A place that changed: its time, the experts' readings there, and what each run heard there instead, each once and in order. */
export type StretchChange = Readonly<{
  onset: number;
  end: number;
  change: Change;
  partings: readonly [Parting, Parting];
  where: string;
  readings: readonly string[];
  heardBefore: readonly string[];
  heardAfter: readonly string[];
}>;

const TOLERANCE = 1e-6;

/** The places on the layer whose parting differs between the runs, in time order, named in the score by the measure table where there is one. */
export function stretchChangesOf(
  before: readonly SummaryPlace[],
  after: readonly SummaryPlace[],
  layer: SummaryPart["layer"],
  measures?: MeasureTable,
): readonly StretchChange[] {
  const runs = [before, after].map((places) =>
    places.filter((each) => each.layer === layer),
  ) as [SummaryPlace[], SummaryPlace[]];
  const parts = runs.map((places) => places.flatMap((place) => place.parts));
  const changes: StretchChange[] = [];
  for (const [onset, end] of piecesOf(parts.flat())) {
    const mid = (onset + end) / 2;
    const [was, is] = parts.map((each) => each.find(covering(mid)));
    const partings = [
      was?.parting ?? "Preferred",
      is?.parting ?? "Preferred",
    ] as const;
    const change = changeOf(...partings);
    const reading = (was ?? is)?.reading;
    if (change === undefined || reading === undefined) continue;
    const next = {
      onset,
      end,
      change,
      partings,
      where: whereOf(onset, runs, measures),
      readings: [reading],
      heardBefore: [was?.heard ?? "the experts' reading"],
      heardAfter: [is?.heard ?? "the experts' reading"],
    };
    const last = changes.at(-1);
    if (
      last &&
      last.change === change &&
      Math.abs(last.end - onset) < TOLERANCE
    )
      changes[changes.length - 1] = joined(last, next);
    else changes.push(next);
  }
  return changes;
}

const covering = (time: number) => (part: SummaryPart) =>
  part.onset <= time && time < part.end;

/** The stretches between consecutive onsets and ends of all the parts. */
function piecesOf(parts: readonly SummaryPart[]): [number, number][] {
  const times = [...parts.flatMap((each) => [each.onset, each.end])].sort(
    (one, other) => one - other,
  );
  const distinct = times.filter(
    (time, index) => index === 0 || time - (times[index - 1] ?? 0) > TOLERANCE,
  );
  return distinct.slice(1).map((end, index) => [distinct[index] ?? 0, end]);
}

const joined = (last: StretchChange, next: StretchChange): StretchChange => ({
  ...last,
  end: next.end,
  readings: once([...last.readings, ...next.readings]),
  heardBefore: once([...last.heardBefore, ...next.heardBefore]),
  heardAfter: once([...last.heardAfter, ...next.heardAfter]),
});

const once = (words: readonly string[]) => [...new Set(words)];

/**
 * Where a time is in the score, by measure and beat. A summary without a measure table names only where each place starts,
 * so there the time is named by a place of either run that starts there, or else by the enclosing place and how far into it the time falls.
 */
function whereOf(
  time: number,
  runs: readonly (readonly SummaryPlace[])[],
  measures: MeasureTable | undefined,
): string {
  if (measures !== undefined) return whereInTable(measures, time);
  const places = runs.flat();
  const named = places.find(
    (each) => Math.abs(each.onset - time) < TOLERANCE,
  )?.where;
  if (named !== undefined) return named;
  const enclosing = places.find((each) => each.onset < time && time < each.end);
  if (enclosing === undefined) return `${time} whole notes in`;
  const into = Number((time - enclosing.onset).toFixed(4));
  return `${into} whole notes into the place from ${enclosing.where}`;
}
