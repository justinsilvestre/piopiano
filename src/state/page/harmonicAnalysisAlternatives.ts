/** The less likely ways of hearing the passage that the analysis page offers to highlight at an event. */
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import {
  type Belief,
  heardUntil,
  spanUntil,
} from "#state/harmonicAnalysis/belief.ts";
import {
  type Interpretation,
  interpretationsAt,
} from "#state/harmonicAnalysis/interpretation.ts";
import { measuresLabel } from "#state/harmonicAnalysis/position.ts";

/** A way of hearing the passage that takes up a reading which the most likely one leaves out. */
export type Alternative = Readonly<{
  interpretation: Interpretation;
  /** The reading that sets the interpretation apart, and the measures it lies in. */
  root: Belief;
  place: string;
  /** That reading, with the readings whose interpretations a user could not tell from this one. */
  rootIds: readonly string[];
}>;

/**
 * The alternatives at the event, the closest to the most likely interpretation first. A reading with no likelihood sets none apart.
 * Readings with the same name in the same row and measures, or whose interpretations take in the same readings, are offered as one,
 * the closest of them standing for the others.
 */
export function alternativesOffered(
  analysis: Analysis,
  eventIndex: number,
): readonly Alternative[] {
  const known = offeredByAnalysis.get(analysis) ?? new Map();
  offeredByAnalysis.set(analysis, known);
  const found = known.get(eventIndex) ?? offeredWorkedOut(analysis, eventIndex);
  known.set(eventIndex, found);
  return found;
}

const offeredByAnalysis = new WeakMap<
  Analysis,
  Map<number, readonly Alternative[]>
>();

/** A likelihood below this shows as none. */
const NO_LIKELIHOOD_BELOW = 0.005;

function offeredWorkedOut(
  analysis: Analysis,
  eventIndex: number,
): readonly Alternative[] {
  const until = heardUntil(analysis, eventIndex);
  const offered: Alternative[] = [];
  const indexOf = new Map<string, number>();
  for (const interpretation of interpretationsAt(analysis, eventIndex)) {
    const { root } = interpretation;
    if (root === undefined || root.likelihood < NO_LIKELIHOOD_BELOW) continue;
    const place = measuresLabel(analysis, spanUntil(root.span, until));
    const keys = [nameKey(root, place), membersKey(interpretation)];
    const index =
      keys.map((key) => indexOf.get(key)).find(isDefined) ?? offered.length;
    const standing: Alternative = offered[index] ?? {
      interpretation,
      root,
      place,
      rootIds: [],
    };
    offered[index] = {
      ...standing,
      rootIds: [...standing.rootIds, root.hypothesis.id],
    };
    for (const key of keys) indexOf.set(key, index);
  }
  return offered;
}

function nameKey({ hypothesis }: Belief, place: string): string {
  return JSON.stringify([hypothesis.layer, hypothesis.label, place]);
}

function membersKey(interpretation: Interpretation): string {
  return JSON.stringify([...interpretation.memberIds].sort());
}

function isDefined<T>(value: T | undefined): value is T {
  return value !== undefined;
}
