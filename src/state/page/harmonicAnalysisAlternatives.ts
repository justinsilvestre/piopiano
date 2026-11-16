/** The less likely ways of hearing the passage that the analysis page offers to highlight at an event. */
import { equals } from "#core/equals.ts";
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
 * Readings with the same name in the same row and measures that overlap, or whose interpretations take in the same readings,
 * are offered as one, the closest of them standing for the others.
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
  for (const interpretation of interpretationsAt(analysis, eventIndex)) {
    const { root } = interpretation;
    if (root === undefined || root.likelihood < NO_LIKELIHOOD_BELOW) continue;
    const place = measuresLabel(analysis, spanUntil(root.span, until));
    const found = {
      interpretation,
      root,
      place,
      rootIds: [root.hypothesis.id],
    };
    const index = offered.findIndex((known) => looksLike(known, found, until));
    const known = offered[index];
    if (known === undefined) offered.push(found);
    else
      offered[index] = {
        ...known,
        rootIds: [...known.rootIds, ...found.rootIds],
      };
  }
  return offered;
}

/** Whether a user could not tell two alternatives apart: they take in the same readings, or their roots have one name in one row and measures and overlap. */
function looksLike(
  known: Alternative,
  found: Alternative,
  until: number,
): boolean {
  const [first, second] = [known.root, found.root];
  const isNamedAlike =
    first.hypothesis.layer === second.hypothesis.layer &&
    first.hypothesis.label === second.hypothesis.label &&
    known.place === found.place;
  const firstEnd = spanUntil(first.span, until).end;
  const secondEnd = spanUntil(second.span, until).end;
  const overlaps = first.span.start < secondEnd && second.span.start < firstEnd;
  return (
    (isNamedAlike && overlaps) ||
    equals(known.interpretation.memberIds, found.interpretation.memberIds)
  );
}
