/**
 * How the engine's standing with each expert's cadence changed between two runs, each cadence matched by its expert, kind, source and place.
 * Where both experts give the cadence and it changed the same way for both, the two are one place.
 */

import {
  type Change,
  cadencePartingOf,
  changeOf,
} from "../changes/reading-change.ts";
import type { Parting } from "../readings/agreed-partings.ts";
import { familyOfKind } from "../references/cadence-of-numerals.ts";
import type { SummaryCadence } from "../runs/summary-piece.ts";

/** A cadence place that changed, with each expert who gives it there, and the conditions its hypotheses fail after, if set aside. */
export type CadenceChange = Readonly<{
  change: Change;
  partings: readonly [Parting, Parting];
  experts: readonly string[];
  cadence: SummaryCadence;
  unmet: readonly string[];
}>;

const TOLERANCE = 1e-6;

export function cadenceChangesOf(
  before: readonly SummaryCadence[],
  after: readonly SummaryCadence[],
): readonly CadenceChange[] {
  const changes: CadenceChange[] = [];
  for (const was of before) {
    const is = after.find((each) => idOf(each) === idOf(was));
    if (is === undefined) continue;
    const partings = [partingOf(was), partingOf(is)] as const;
    const change = changeOf(...partings);
    if (change === undefined) continue;
    const next = {
      change,
      partings,
      experts: [is.expert],
      cadence: is,
      unmet: is.unmet ?? [],
    };
    const same = changes.findIndex((each) => isSamePlace(each, next));
    const known = changes[same];
    if (known === undefined) changes.push(next);
    else changes[same] = { ...known, experts: [...known.experts, is.expert] };
  }
  return changes;
}

const idOf = (cadence: SummaryCadence) =>
  [cadence.expert, cadence.source, cadence.kind, cadence.where].join("|");

const partingOf = (cadence: SummaryCadence) =>
  cadencePartingOf(cadence.atTheTime, cadence.hindsight);

/** Whether another expert's cadence is the same shared cadence changed the same way: of the family, and at the place or within a beat of it. */
function isSamePlace(known: CadenceChange, next: CadenceChange): boolean {
  const [one, other] = [known.cadence, next.cadence];
  if (known.experts.includes(other.expert)) return false;
  if (one.agreement !== "Both" || other.agreement !== "Both") return false;
  if (known.change !== next.change) return false;
  if (familyOfKind(one.kind) !== familyOfKind(other.kind)) return false;
  if (one.where === other.where) return true;
  return (
    one.onset !== undefined &&
    other.onset !== undefined &&
    Math.abs(one.onset - other.onset) <= (one.beat ?? 0) + TOLERANCE
  );
}
