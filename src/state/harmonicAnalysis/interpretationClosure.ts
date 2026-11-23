/**
 * How an interpretation grows from the paths it takes: it takes every other live hypothesis whose dependence the members meet,
 * and of rivals over the same music, the one that comes first in the order of `compareCandidates`.
 */
import { compare } from "#core/compare.ts";
import {
  type Analysis,
  groundIdsAt,
  hypothesisOf,
  rivalIdsBy,
  type Span,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  type Belief,
  beliefIn,
  compareByLikelihood,
} from "#state/harmonicAnalysis/belief.ts";
import { groundGroupsAt } from "#state/harmonicAnalysis/groundGroups.ts";
import { heldHarmony } from "#state/harmonicAnalysis/patterns/embellishingChord.ts";
import { standsAsHeardSoFar } from "#state/harmonicAnalysis/standsAsHeardSoFar.ts";

/**
 * The members of an interpretation, each with the stretches of the passage it holds for.
 * A member of a best path holds once for each time the path takes it, as a key the music comes back to does.
 */
export type Members = ReadonlyMap<string, readonly Span[]>;

/**
 * The given members, with every candidate whose dependence they meet, and none that competes with a member over the same music.
 * The candidates are the live hypotheses that are not themselves ranked, each resting on what it rests on after the event, with the rivals found by then.
 * Of rivals that could each be taken, the one first in order is taken, together with what it rests on, though that may come later in order.
 */
export function interpretationClosure(
  analysis: Analysis,
  eventIndex: number,
  candidates: readonly Belief[],
  members: Members,
): Members {
  const ordered = candidates
    .filter((each) => !isRuledOut(analysis, eventIndex, members, each))
    .sort(compareCandidates);
  const fits = fitsFinder(analysis, eventIndex);
  const possible = grown(ordered, members, fits);
  const outranked = outrankedAmong(analysis, eventIndex, ordered, possible);
  return grown(
    ordered.filter(
      ({ hypothesis: { id } }) => possible.has(id) && !outranked.has(id),
    ),
    members,
    (found, belief) =>
      !isRuledOut(analysis, eventIndex, found, belief) && fits(found, belief),
  );
}

/**
 * Orders the candidates for an interpretation: the likeliest first (see `compareByLikelihood`), then, of readings alike in that,
 * the one begun first, so that a reading followed since it began is not displaced by an equally likely one begun later.
 * Readings begun together come by id, so that the order never depends on the order in which they were proposed.
 */
function compareCandidates(first: Belief, second: Belief): number {
  return (
    compareByLikelihood(first, second) ||
    compare(
      [first.span.start, first.hypothesis.id],
      [second.span.start, second.hypothesis.id],
    )
  );
}

/** The members with every candidate that the test admits, given those found so far. Adding one can admit another, so the search repeats. */
function grown(
  candidates: readonly Belief[],
  members: Members,
  admits: (found: Members, belief: Belief) => boolean,
): Members {
  const found = new Map(members);
  let isGrowing = true;
  while (isGrowing) {
    isGrowing = false;
    for (const belief of candidates) {
      if (found.has(belief.hypothesis.id) || !admits(found, belief)) continue;
      found.set(belief.hypothesis.id, [belief.span]);
      isGrowing = true;
    }
  }
  return found;
}

/**
 * The ids of the candidates that lose to a rival over the same music. Going through the candidates in order,
 * each that could be taken (is `possible`) keeps its place, with the candidates it rests on,
 * and puts its rivals out.
 */
function outrankedAmong(
  analysis: Analysis,
  eventIndex: number,
  ordered: readonly Belief[],
  possible: Members,
): ReadonlySet<string> {
  const byId = new Map(ordered.map((each) => [each.hypothesis.id, each]));
  const kept = new Set<string>();
  const outranked = new Set<string>();
  const keep = (belief: Belief) => {
    const { id } = belief.hypothesis;
    if (kept.has(id) || outranked.has(id) || !possible.has(id)) return;
    kept.add(id);
    for (const rival of rivalIdsBy(analysis, id, eventIndex)) {
      const other = byId.get(rival);
      if (
        other !== undefined &&
        !kept.has(rival) &&
        overlaps(other.span, belief.span) &&
        !isHeldOver(
          analysis,
          [belief.hypothesis.id, belief.span],
          [rival, other.span],
        )
      )
        outranked.add(rival);
    }
    groundIdsAt(analysis, eventIndex, id)
      .flatMap((ground) => byId.get(ground) ?? [])
      .sort(compareCandidates)
      .forEach(keep);
  };
  ordered.forEach(keep);
  return outranked;
}

/**
 * Whether a member is a rival of the hypothesis where the two hold together.
 * Two hypotheses found competing once stay rivals, though their spans may since have come apart, as when a chord is heard to end sooner.
 * Such a member leaves the hypothesis out only where it still holds over some of the same music, and unless one is a harmony held over the other (see `isHeldOver`).
 */
function isRuledOut(
  analysis: Analysis,
  eventIndex: number,
  members: Members,
  belief: Belief,
): boolean {
  const { id } = belief.hypothesis;
  return rivalIdsBy(analysis, id, eventIndex).some((rival) =>
    (members.get(rival) ?? []).some(
      (span) =>
        overlaps(span, belief.span) &&
        !isHeldOver(analysis, [id, belief.span], [rival, span]),
    ),
  );
}

/**
 * Whether one of two readings, each given by its id and the stretch it holds, is a held harmony and the other a chord within its stretch.
 * The analysis lists them as rivals, but a held harmony is a broader view of the chords beneath it, not another answer to which chord sounds:
 * an analysis may name every chord of such a passage or only the harmony beneath them (Burstein & Straus, p. 331).
 */
function isHeldOver(
  analysis: Analysis,
  [oneId, oneSpan]: readonly [string, Span],
  [otherId, otherSpan]: readonly [string, Span],
): boolean {
  const isHeld = (id: string) =>
    hypothesisOf(analysis, id)?.pattern?.id === heldHarmony.id;
  const isChordWithin = (id: string, span: Span, outer: Span) =>
    hypothesisOf(analysis, id)?.layer === "Harmony" && isWithin(span, outer);
  return (
    (isHeld(oneId) && isChordWithin(otherId, otherSpan, oneSpan)) ||
    (isHeld(otherId) && isChordWithin(oneId, oneSpan, otherSpan))
  );
}

/** Whether the first stretch lies within the second; one still going on lies within another still going on. */
function isWithin(inner: Span, outer: Span): boolean {
  if (inner.start < outer.start) return false;
  if (outer.end === undefined) return true;
  return inner.end !== undefined && inner.end <= outer.end;
}

/**
 * Finds whether the members hold at least one ground of each group a hypothesis needs, where the hypothesis holds,
 * or else hold a progression as far as it has been heard (see `standsAsHeardSoFar`). The groups of each hypothesis are worked out once.
 */
function fitsFinder(
  analysis: Analysis,
  eventIndex: number,
): (members: Members, belief: Belief) => boolean {
  const known = new Map<string, readonly (readonly string[])[]>();
  const groupsOf = (id: string) => {
    const found = known.get(id) ?? groundGroupsAt(analysis, eventIndex, id);
    known.set(id, found);
    return found;
  };
  const beliefOf = (id: string) => beliefIn(analysis, id, eventIndex);
  return (members, belief) => {
    const { id } = belief.hypothesis;
    if (hypothesisOf(analysis, id) === undefined) return false;
    const groups = groupsOf(id);
    const holds = holdsFinder(beliefOf, members, belief, groups.flat());
    return (
      groups.every((group) => group.some(holds)) ||
      standsAsHeardSoFar(analysis, eventIndex, id, holds)
    );
  };
}

/**
 * Finds whether the members hold a ground where the hypothesis holds,
 * or hold one that leads straight into another of its layer that does, among the grounds given.
 * A ground of the hypothesis's own layer that itself begins where the hypothesis ends also counts, as the chord that ends a held harmony does.
 */
function holdsFinder(
  beliefOf: (id: string) => Belief | undefined,
  members: Members,
  belief: Belief,
  grounds: readonly string[],
): (ground: string) => boolean {
  const layerOf = (ground: string) => beliefOf(ground)?.hypothesis.layer;
  const startsAt = (ground: string, time: number) =>
    (members.get(ground) ?? []).some((span) => span.start === time);
  const holds = (ground: string): boolean => {
    const spans = members.get(ground) ?? [];
    if (spans.some((span) => overlaps(span, belief.span))) return true;
    if (
      spans.some(
        (span) =>
          span.start === belief.span.end &&
          beliefOf(ground)?.span.start === span.start,
      ) &&
      layerOf(ground) === belief.hypothesis.layer
    )
      return true;
    return grounds.some(
      (next) =>
        next !== ground &&
        layerOf(next) === layerOf(ground) &&
        spans.some(
          (span) => span.end !== undefined && startsAt(next, span.end),
        ) &&
        holds(next),
    );
  };
  return holds;
}

function overlaps(first: Span, second: Span): boolean {
  const endsAfter = (span: Span, time: number) =>
    span.end === undefined || span.end > time;
  return endsAfter(first, second.start) && endsAfter(second, first.start);
}
