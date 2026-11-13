/**
 * Ways of hearing the whole of the music so far. A reading is a set of hypotheses that can all hold together:
 * no two of them are rivals, and each has everything it depends on.
 * Readings are worked out from the hypotheses' links, so an analysis does not list them.
 */
import {
  type Analysis,
  groupOf,
  rivalIdsOf,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  type Belief,
  beliefsAt,
  SET_ASIDE_BELOW,
} from "#state/harmonicAnalysis/belief.ts";

export type Readings = Readonly<{
  /** The hypotheses of the best-supported reading. */
  best: ReadonlySet<string>;
  /** The other readings, from the one with the best-supported root down. */
  alternatives: readonly Alternative[];
}>;

/** A reading other than the best-supported one, as what it changes of that one: everything else it has in common with it. */
export type Alternative = Readonly<{
  /**
   * What sets the reading apart: the hypothesis it takes up that the best-supported reading leaves out,
   * on which its other differences depend.
   */
  root: Belief;
  /** The hypotheses it takes up that the best-supported reading leaves out, and those of the best-supported reading it leaves out. */
  takenUp: readonly string[];
  leftOut: readonly string[];
}>;

/**
 * The readings after the given event: the best supported, and one for each live hypothesis it leaves out.
 * An alternative is named after its root, and each root gives one reading: the one that otherwise keeps to the best-supported hypotheses.
 */
export function readingsAt(analysis: Analysis, eventIndex: number): Readings {
  const latest = latestByAnalysis.get(analysis);
  if (latest?.eventIndex === eventIndex) return latest.readings;
  const readings = readingsAmong(analysis, beliefsAt(analysis, eventIndex));
  latestByAnalysis.set(analysis, { eventIndex, readings });
  return readings;
}

/** The hypotheses of one reading: the best-supported one, or the alternative with the given root, if there is one. */
export function membersOf(
  readings: Readings,
  rootId: string | undefined,
): ReadonlySet<string> | undefined {
  if (rootId === undefined) return readings.best;
  const alternative = readings.alternatives.find(
    ({ root }) => root.hypothesis.id === rootId,
  );
  if (alternative === undefined) return undefined;
  const members = new Set(readings.best);
  for (const id of alternative.leftOut) members.delete(id);
  for (const id of alternative.takenUp) members.add(id);
  return members;
}

/** The readings last worked out for each analysis, since one drawing of the page asks for the same ones several times. */
const latestByAnalysis = new WeakMap<
  Analysis,
  Readonly<{ eventIndex: number; readings: Readings }>
>();

/**
 * The live hypotheses of one group, from the best supported down, with their links as positions in the group.
 * Whether a hypothesis belongs to a reading never turns on a hypothesis outside its group, so each group is gone through on its own,
 * and by position rather than by id, which is what keeps a long piece quick.
 */
type Group = Readonly<{
  beliefs: Belief[];
  /** For each hypothesis, the positions of those it depends on, or nothing if one of them is not live. */
  grounds: (readonly number[] | undefined)[];
  rivals: (readonly number[])[];
}>;

/** Which hypotheses of a group a reading takes up, by position: 1 for those it does. */
type Taken = Uint8Array;

function readingsAmong(
  analysis: Analysis,
  beliefs: readonly Belief[],
): Readings {
  const live = beliefs
    .filter((belief) => belief.support >= SET_ASIDE_BELOW)
    .map((belief, order) => ({ belief, order }))
    .sort((a, b) => b.belief.support - a.belief.support || a.order - b.order)
    .map(({ belief }) => belief);
  const { groups, places } = grouped(analysis, live);
  const bests = new Map<Group, Taken>();
  const best = new Set<string>();
  for (const group of groups) {
    const taken = grown(group, undefined) as Taken;
    bests.set(group, taken);
    group.beliefs.forEach((belief, position) => {
      if (taken[position]) best.add(belief.hypothesis.id);
    });
  }
  const alternatives = new Map<string, Alternative>();
  for (const belief of live) {
    const place = places.get(belief.hypothesis.id);
    const taken = place && bests.get(place.group);
    if (place === undefined || taken === undefined || taken[place.position])
      continue;
    const alternative = alternativeWith(place.group, taken, place.position);
    if (alternative && !alternatives.has(alternative.root.hypothesis.id))
      alternatives.set(alternative.root.hypothesis.id, alternative);
  }
  return {
    best,
    alternatives: [...alternatives.values()].sort(
      (a, b) => b.root.support - a.root.support,
    ),
  };
}

/** The live hypotheses in their groups, and the group and position of each. */
function grouped(analysis: Analysis, live: readonly Belief[]) {
  const byName = new Map<string, Group>();
  const places = new Map<string, { group: Group; position: number }>();
  for (const belief of live) {
    const { id } = belief.hypothesis;
    const name = groupOf(analysis, id);
    const group = byName.get(name) ?? { beliefs: [], grounds: [], rivals: [] };
    byName.set(name, group);
    places.set(id, { group, position: group.beliefs.length });
    group.beliefs.push(belief);
  }
  const positionsOf = (ids: readonly string[]) =>
    ids.map((id) => places.get(id)?.position);
  for (const group of byName.values())
    for (const { hypothesis } of group.beliefs) {
      const grounds = positionsOf(hypothesis.dependsOn ?? []);
      group.grounds.push(
        grounds.includes(undefined) ? undefined : (grounds as number[]),
      );
      group.rivals.push(
        positionsOf(rivalIdsOf(analysis, hypothesis.id)).filter(
          (position) => position !== undefined,
        ),
      );
    }
  return { groups: [...byName.values()], places };
}

/**
 * The reading of a group that first takes up the hypothesis at the given position, if one is given, and then every hypothesis that fits,
 * the best supported first. There is none if the given hypothesis cannot be taken up at all.
 */
function grown(group: Group, seed: number | undefined): Taken | undefined {
  const taken = new Uint8Array(group.beliefs.length);
  if (seed !== undefined && !add(group, taken, seed)) return undefined;
  for (let position = 0; position < taken.length; position++)
    add(group, taken, position);
  return taken;
}

/**
 * Takes up a hypothesis and everything it depends on, and tells whether it could.
 * It cannot, and nothing changes, if that would bring in a rival of a hypothesis already taken up or something no longer live.
 */
function add(group: Group, taken: Taken, position: number): boolean {
  if (taken[position]) return true;
  const added: number[] = [];
  const pending = [position];
  while (pending.length > 0) {
    const each = pending.pop() as number;
    if (taken[each]) continue;
    const grounds = group.grounds[each];
    const hasRival = group.rivals[each]?.some((rival) => taken[rival]);
    if (grounds === undefined || hasRival) {
      for (const one of added) taken[one] = 0;
      return false;
    }
    taken[each] = 1;
    added.push(each);
    for (const ground of grounds) pending.push(ground);
  }
  return true;
}

/** The alternative that takes up the hypothesis at the given position, which the best-supported reading of its group leaves out. */
function alternativeWith(
  group: Group,
  best: Taken,
  seed: number,
): Alternative | undefined {
  const taken = grown(group, seed);
  if (taken === undefined) return undefined;
  const takenUp: string[] = [];
  const leftOut: string[] = [];
  const own = new Uint8Array(taken.length);
  group.beliefs.forEach(({ hypothesis }, position) => {
    if (taken[position] && !best[position]) {
      own[position] = 1;
      takenUp.push(hypothesis.id);
    } else if (best[position] && !taken[position]) leftOut.push(hypothesis.id);
  });
  const root = rootOf(group, own);
  return root && { root, takenUp, leftOut };
}

/**
 * Of a reading's own hypotheses that depend on none of its other own hypotheses, the one that comes first in the music,
 * or the best supported of those that begin together.
 */
function rootOf(group: Group, own: Taken): Belief | undefined {
  let root: Belief | undefined;
  group.beliefs.forEach((belief, position) => {
    const restsOnOwn = group.grounds[position]?.some((ground) => own[ground]);
    if (!own[position] || restsOnOwn) return;
    if (root === undefined || belief.span.start < root.span.start)
      root = belief;
  });
  return root;
}
