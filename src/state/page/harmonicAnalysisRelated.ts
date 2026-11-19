/**
 * The order in which a closer look lists the readings related to the one chosen, so that the few a learner needs at that moment come first:
 * the nearest rivals, the rivals the notes ruled out last, and the readings it carries that were heard last.
 */
import { compare } from "#core/compare.ts";
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import { type Belief, historyOf } from "#state/harmonicAnalysis/belief.ts";

/** How many readings of a list a closer look shows at first, and the longest list it shows whole. */
const FEW = 3;
const LONGEST_SHOWN_WHOLE = 5;

/** The few readings of a list that a closer look shows at first, and the rest, which it shows on request. */
export function fewFirst(
  beliefs: readonly Belief[],
): Readonly<{ few: readonly Belief[]; rest: readonly Belief[] }> {
  if (beliefs.length <= LONGEST_SHOWN_WHOLE) return { few: beliefs, rest: [] };
  return { few: beliefs.slice(0, FEW), rest: beliefs.slice(FEW) };
}

/** The rivals, each name once, the likeliest first. */
export function nearestFirst(beliefs: readonly Belief[]): readonly Belief[] {
  return [...namedOnceAnywhere(beliefs)].sort((a, b) =>
    compare(orderOf(a), orderOf(b)),
  );
}

/** The rivals the notes ruled out, each name once, those ruled out last first. */
export function lastRuledOutFirst(
  analysis: Analysis,
  eventIndex: number,
  beliefs: readonly Belief[],
): readonly Belief[] {
  const ruledOutAt = (belief: Belief) =>
    historyOf(analysis, belief.hypothesis.id, eventIndex).at(-1)?.eventIndex ??
    belief.emergedAt;
  return [...namedOnceAnywhere(beliefs)].sort(
    (a, b) => ruledOutAt(b) - ruledOutAt(a),
  );
}

/** The readings carried, those that stand best first, and of those the ones over the music heard last. */
export function lastHeardFirst(beliefs: readonly Belief[]): readonly Belief[] {
  return [...beliefs].sort((a, b) =>
    compare(
      [STANDING_ORDER[a.standing], -a.span.start],
      [STANDING_ORDER[b.standing], -b.span.start],
    ),
  );
}

/** The beliefs with each name in each row once, wherever it begins: the one that stands best, and of those the likeliest. */
function namedOnceAnywhere(beliefs: readonly Belief[]): readonly Belief[] {
  const best = new Map<string, Belief>();
  const nameOf = ({ hypothesis }: Belief) =>
    JSON.stringify([hypothesis.layer, hypothesis.label]);
  for (const belief of beliefs) {
    const known = best.get(nameOf(belief));
    if (known === undefined || compare(orderOf(belief), orderOf(known)) < 0)
      best.set(nameOf(belief), belief);
  }
  return [...best.values()];
}

function orderOf(belief: Belief) {
  return [STANDING_ORDER[belief.standing], -belief.likelihood] as const;
}

const STANDING_ORDER = { Live: 0, SetAside: 1, RuledOut: 2 } as const;
