/**
 * Ways of hearing the whole passage so far. A reading is a set of hypotheses that can all hold together:
 * no two of them are rivals, and each has everything it depends on.
 * Readings are worked out from the hypotheses' links, so an analysis does not list them.
 */
import {
  type Analysis,
  hypothesisOf,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  type Numbering,
  numberingOf,
} from "#state/harmonicAnalysis/analysisNumbering.ts";
import {
  type Belief,
  beliefsAt,
  SET_ASIDE_BELOW,
} from "#state/harmonicAnalysis/belief.ts";
import { rankedReadingsAt } from "#state/harmonicAnalysis/rankedReadings.ts";

export type Reading = Readonly<{
  memberIds: ReadonlySet<string>;
  /**
   * What sets the reading apart from the most likely one: the hypothesis it takes up that the most likely reading leaves out,
   * on which its other differences depend. Absent for the most likely reading itself.
   */
  root: Belief | undefined;
}>;

/** The most hypotheses left out of the best-supported reading that each seed an alternative, so that the work stays bounded. */
const MOST_ALTERNATIVES = 24;

/**
 * The readings of the passage after the given event: the most likely first, then one for each live hypothesis it leaves out.
 * Where the analysis ranks its readings, they come from its rankings (see `rankedReadings.ts`). Otherwise the most likely is built
 * from the best-supported hypotheses, and each alternative from one hypothesis it leaves out, from the best supported down, up to a limit,
 * keeping otherwise to the best-supported hypotheses.
 */
export function readingsAt(
  analysis: Analysis,
  eventIndex: number,
): readonly Reading[] {
  const known = readingsByAnalysis.get(analysis) ?? new Map();
  readingsByAnalysis.set(analysis, known);
  const found =
    known.get(eventIndex) ??
    rankedReadingsAt(analysis, eventIndex) ??
    readingsWorkedOut(analysis, eventIndex);
  known.set(eventIndex, found);
  return found;
}

const readingsByAnalysis = new WeakMap<
  Analysis,
  Map<number, readonly Reading[]>
>();

function readingsWorkedOut(
  analysis: Analysis,
  eventIndex: number,
): readonly Reading[] {
  const live = beliefsAt(analysis, eventIndex)
    .filter((belief) => belief.support >= SET_ASIDE_BELOW)
    .map((belief, order) => ({ belief, order }))
    .sort((a, b) => b.belief.support - a.belief.support || a.order - b.order)
    .map(({ belief }) => belief);
  const numbering = numberingOf(analysis);
  const order = Int32Array.from(
    live.map((belief) => numbering.numberOf.get(belief.hypothesis.id) ?? -1),
  );
  const closure = closureFinder(numbering, order);
  const bestMembers = closure.grown(closure.building());
  const best = idsOf(numbering, bestMembers);
  const alternatives = new Map<string, Reading>();
  const seeds = live
    .filter((belief) => !best.has(belief.hypothesis.id))
    .slice(0, MOST_ALTERNATIVES);
  for (const belief of seeds) {
    const reading = closure.building();
    const seed = numbering.numberOf.get(belief.hypothesis.id) ?? -1;
    if (!closure.add(reading, seed)) continue;
    const memberIds = idsOf(numbering, closure.grown(reading));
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

function idsOf(numbering: Numbering, members: Uint8Array): ReadonlySet<string> {
  const found = new Set<string>();
  members.forEach((isMember, index) => {
    if (isMember === 1) found.add(numbering.ids[index] as string);
  });
  return found;
}

/** A reading being built: its members, and the hypotheses ruled out as rivals of a member. */
type Building = Readonly<{ members: Uint8Array; blocked: Uint8Array }>;

/**
 * Adding hypotheses to a reading, each with everything it depends on, unless that would bring in a rival of a member,
 * a rival of another hypothesis brought in with it, or something no longer live. The live hypotheses are given best supported first.
 */
function closureFinder(numbering: Numbering, live: Int32Array) {
  const count = numbering.ids.length;
  const isLive = new Uint8Array(count);
  for (const each of live) if (each >= 0) isLive[each] = 1;
  // Each closure marks what it takes in, and the rivals of those, with a number of its own, so that the marks need no clearing.
  const taken = new Int32Array(count);
  const rivalled = new Int32Array(count);
  let mark = 0;
  const building = (): Building => ({
    members: new Uint8Array(count),
    blocked: new Uint8Array(count),
  });
  const add = ({ members, blocked }: Building, id: number): boolean => {
    if (id < 0) return false;
    mark++;
    const added: number[] = [];
    const pending = [id];
    while (pending.length > 0) {
      const each = pending.pop() as number;
      if (members[each] === 1 || taken[each] === mark) continue;
      if (isLive[each] !== 1 || blocked[each] === 1 || rivalled[each] === mark)
        return false;
      taken[each] = mark;
      added.push(each);
      for (const rival of numbering.rivals[each] as Int32Array) {
        if (taken[rival] === mark) return false;
        rivalled[rival] = mark;
      }
      for (const ground of numbering.dependsOn[each] as Int32Array)
        pending.push(ground);
    }
    for (const each of added) {
      members[each] = 1;
      for (const rival of numbering.rivals[each] as Int32Array)
        blocked[rival] = 1;
    }
    return true;
  };
  /** Adds every live hypothesis that fits, taking the best supported first. */
  const grown = (reading: Building): Uint8Array => {
    for (const each of live) add(reading, each);
    return reading.members;
  };
  return { building, add, grown };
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
