/**
 * Ways of hearing the whole passage so far. A reading is a set of hypotheses that can all hold together:
 * no two of them are rivals, and each has everything it depends on.
 * Readings are worked out from the hypotheses' links, so an analysis does not list them.
 */
import {
  type Analysis,
  hypothesisOf,
  rivalIdsOf,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  type Belief,
  beliefsAt,
  SET_ASIDE_BELOW,
} from "#state/harmonicAnalysis/belief.ts";

export type Reading = Readonly<{
  memberIds: ReadonlySet<string>;
  /**
   * What sets the reading apart from the best-supported one: the hypothesis it takes up that the best-supported reading leaves out,
   * on which its other differences depend. Absent for the best-supported reading itself.
   */
  root: Belief | undefined;
}>;

/**
 * The readings of the passage after the given event: the best supported first, then one for each live hypothesis it leaves out,
 * from the best supported down. An alternative is named after its root, and each root gives one reading:
 * the one that otherwise keeps to the best-supported hypotheses.
 */
export function readingsAt(
  analysis: Analysis,
  eventIndex: number,
): readonly Reading[] {
  const live = beliefsAt(analysis, eventIndex)
    .filter((belief) => belief.support >= SET_ASIDE_BELOW)
    .map((belief, order) => ({ belief, order }))
    .sort((a, b) => b.belief.support - a.belief.support || a.order - b.order)
    .map(({ belief }) => belief);
  const best = grown(analysis, live, new Set());
  const alternatives = new Map<string, Reading>();
  for (const belief of live) {
    if (best.has(belief.hypothesis.id)) continue;
    const seeded = withClosure(analysis, live, new Set(), belief.hypothesis.id);
    if (seeded === undefined) continue;
    const memberIds = grown(analysis, live, seeded);
    const root = rootOf(analysis, live, memberIds, best);
    if (root !== undefined && !alternatives.has(root.hypothesis.id))
      alternatives.set(root.hypothesis.id, { memberIds, root });
  }
  return [
    { memberIds: best, root: undefined },
    ...[...alternatives.values()].sort(
      (a, b) => (b.root?.support ?? 0) - (a.root?.support ?? 0),
    ),
  ];
}

/** Adds every live hypothesis that fits, taking the best supported first. */
function grown(
  analysis: Analysis,
  live: readonly Belief[],
  start: ReadonlySet<string>,
): ReadonlySet<string> {
  return live.reduce<ReadonlySet<string>>(
    (members, belief) =>
      withClosure(analysis, live, members, belief.hypothesis.id) ?? members,
    start,
  );
}

/**
 * The members together with a hypothesis and everything it depends on,
 * or nothing if that would bring in a rival of a member or something no longer live.
 */
function withClosure(
  analysis: Analysis,
  live: readonly Belief[],
  members: ReadonlySet<string>,
  id: string,
): ReadonlySet<string> | undefined {
  const liveIds = new Set(live.map((belief) => belief.hypothesis.id));
  const next = new Set(members);
  const pending = [id];
  while (pending.length > 0) {
    const each = pending.pop() as string;
    if (next.has(each)) continue;
    if (!liveIds.has(each)) return undefined;
    if (rivalIdsOf(analysis, each).some((rival) => next.has(rival)))
      return undefined;
    next.add(each);
    pending.push(...(hypothesisOf(analysis, each)?.dependsOn ?? []));
  }
  return next;
}

/**
 * Of the reading's own hypotheses that depend on none of its other own hypotheses, the one that comes first in the passage,
 * or the best supported of those that begin together.
 */
function rootOf(
  analysis: Analysis,
  live: readonly Belief[],
  memberIds: ReadonlySet<string>,
  best: ReadonlySet<string>,
): Belief | undefined {
  const own = live.filter(
    ({ hypothesis }) =>
      memberIds.has(hypothesis.id) && !best.has(hypothesis.id),
  );
  const ownIds = new Set(own.map((belief) => belief.hypothesis.id));
  const [first] = own
    .filter(
      ({ hypothesis }) =>
        !(hypothesisOf(analysis, hypothesis.id)?.dependsOn ?? []).some((id) =>
          ownIds.has(id),
        ),
    )
    .map((belief, order) => ({ belief, order }))
    .sort(
      (a, b) => a.belief.span.start - b.belief.span.start || a.order - b.order,
    );
  return first?.belief;
}
