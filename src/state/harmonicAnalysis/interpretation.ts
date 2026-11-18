/**
 * Ways of hearing the whole passage so far. An interpretation is a set of hypotheses that can all hold together:
 * no two of them are rivals, and each has everything it depends on.
 * Interpretations are worked out from the hypotheses' links, so an analysis does not list them.
 */
import { keptRecently } from "#core/keptRecently.ts";
import {
  type Analysis,
  hypothesisOf,
  rankingsAt,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  type Numbering,
  numberingOf,
} from "#state/harmonicAnalysis/analysisNumbering.ts";
import { type Belief, liveBeliefsAt } from "#state/harmonicAnalysis/belief.ts";
import {
  alternativesRankedAt,
  mostLikelyRankedAt,
} from "#state/harmonicAnalysis/rankedInterpretations.ts";

export type Interpretation = Readonly<{
  memberIds: ReadonlySet<string>;
  /**
   * What sets the interpretation apart from the most likely one: the hypothesis it takes up that the most likely interpretation leaves out,
   * on which its other differences depend. Absent for the most likely interpretation itself.
   */
  root: Belief | undefined;
}>;

/** The most hypotheses left out of the most likely interpretation that each seed an alternative, so that the work stays bounded. */
const MOST_ALTERNATIVES = 24;

/**
 * The interpretations of the passage after the given event: the most likely first, then one for each live hypothesis it leaves out.
 * Where the analysis ranks its hypotheses, the interpretations come from its rankings (see `rankedInterpretations.ts`). Otherwise the most likely is built
 * from the likeliest hypotheses, and each alternative from one hypothesis it leaves out, from the likeliest down, up to a limit,
 * keeping otherwise to the likeliest hypotheses.
 */
export function interpretationsAt(
  analysis: Analysis,
  eventIndex: number,
): readonly Interpretation[] {
  return kept(allKept, analysis, eventIndex, () => {
    const alternatives = alternativesRankedAt(analysis, eventIndex);
    if (alternatives === undefined)
      return interpretationsWorkedOut(analysis, eventIndex);
    const mostLikely = mostLikelyInterpretationAt(analysis, eventIndex);
    return mostLikely === undefined
      ? alternatives
      : [mostLikely, ...alternatives];
  });
}

/** The most likely interpretation after the event, the first of `interpretationsAt`, worked out without the alternatives where the analysis ranks its hypotheses. */
export function mostLikelyInterpretationAt(
  analysis: Analysis,
  eventIndex: number,
): Interpretation | undefined {
  return kept(mostLikelyKept, analysis, eventIndex, () =>
    rankingsAt(analysis, eventIndex) === undefined
      ? interpretationsAt(analysis, eventIndex)[0]
      : mostLikelyRankedAt(analysis, eventIndex),
  );
}

type Kept<Value> = WeakMap<Analysis, Map<number, Value>>;

/** How many events' interpretations are kept, enough for the events around the cursor. */
const INTERPRETATIONS_KEPT = 16;
const allKept: Kept<readonly Interpretation[]> = new WeakMap();
const mostLikelyKept: Kept<Interpretation | undefined> = new WeakMap();

function kept<Value>(
  values: Kept<Value>,
  analysis: Analysis,
  eventIndex: number,
  workOut: () => Value,
): Value {
  const known = values.get(analysis) ?? new Map<number, Value>();
  values.set(analysis, known);
  return keptRecently(known, eventIndex, INTERPRETATIONS_KEPT, workOut);
}

function interpretationsWorkedOut(
  analysis: Analysis,
  eventIndex: number,
): readonly Interpretation[] {
  const live = liveBeliefsAt(analysis, eventIndex);
  const numbering = numberingOf(analysis);
  const order = Int32Array.from(
    live.map((belief) => numbering.numberOf.get(belief.hypothesis.id) ?? -1),
  );
  const closure = closureFinder(numbering, order);
  const bestMembers = closure.grown(closure.building());
  const best = idsOf(numbering, bestMembers);
  const alternatives = new Map<string, Interpretation>();
  const seeds = live
    .filter((belief) => !best.has(belief.hypothesis.id))
    .slice(0, MOST_ALTERNATIVES);
  for (const belief of seeds) {
    const interpretation = closure.building();
    const seed = numbering.numberOf.get(belief.hypothesis.id) ?? -1;
    if (!closure.add(interpretation, seed)) continue;
    const memberIds = idsOf(numbering, closure.grown(interpretation));
    const root = rootOf(analysis, live, memberIds, best);
    if (root !== undefined && !alternatives.has(root.hypothesis.id))
      alternatives.set(root.hypothesis.id, { memberIds, root });
  }
  return [
    { memberIds: best, root: undefined },
    ...[...alternatives.values()].sort(
      (a, b) => (b.root?.likelihood ?? 0) - (a.root?.likelihood ?? 0),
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

/** An interpretation being built: its members, and the hypotheses ruled out as rivals of a member. */
type Building = Readonly<{ members: Uint8Array; blocked: Uint8Array }>;

/**
 * Adding hypotheses to an interpretation, each with everything it depends on, unless that would bring in a rival of a member,
 * a rival of another hypothesis brought in with it, or something no longer live. The live hypotheses are given from the likeliest down.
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
  /** Adds every live hypothesis that fits, taking the likeliest first. */
  const grown = (building: Building): Uint8Array => {
    for (const each of live) add(building, each);
    return building.members;
  };
  return { building, add, grown };
}

/**
 * Of the interpretation's own hypotheses that depend on none of its other own hypotheses, the one that comes first in the passage,
 * or the likeliest of those that begin together.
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
