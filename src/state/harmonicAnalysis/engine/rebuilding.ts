/**
 * Working out a derived layer again from what changed. A builder finds each of its hypotheses from one hypothesis of the layer below,
 * its anchor, and the hypotheses around the anchor in time. Only the anchors near a change are worked from again:
 * those that changed, and those whose span, widened by an event on each side, meets the span of a hypothesis that changed
 * or the latest event, whose notes are new. The hypotheses found from the other anchors stay as they were.
 * A builder that follows chains of hypotheses works again from every hypothesis whose chain may reach a change.
 */

import {
  type Hypothesis,
  isLive,
  type Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { Changes } from "#state/harmonicAnalysis/engine/revision.ts";

/** The first and last events of a span, both included. */
export type Range = readonly [number, number];

/** Spans of events, merged where they overlap and in order of where they begin, so that whether a span meets one of them is found by halving. */
export type Ranges = Readonly<{ merged: readonly Range[] }>;

/** The spans of the builder's inputs that changed, before and after, and the latest event. */
export function changedRanges(
  changes: Changes,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  isInput: (hypothesis: Hypothesis) => boolean,
  latest: number,
): Ranges {
  const ranges: Range[] = [[latest, latest]];
  for (const [id, earlier] of changes)
    for (const version of [earlier, hypotheses.get(id)])
      if (version !== undefined && isInput(version))
        ranges.push(rangeOf(version, 0));
  return { merged: mergedRanges(ranges) };
}

/** The ranges with more ranges added. */
export function withRanges(ranges: Ranges, more: readonly Range[]): Ranges {
  if (more.length === 0) return ranges;
  return { merged: mergedRanges([...ranges.merged, ...more]) };
}

/** The spans, with those that share an event joined into one, in order. */
export function mergedRanges(ranges: readonly Range[]): readonly Range[] {
  const sorted = [...ranges].sort(([one], [other]) => one - other);
  const merged: [number, number][] = [];
  for (const [start, end] of sorted) {
    const last = merged.at(-1);
    if (last !== undefined && start <= last[1])
      last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }
  return merged;
}

/**
 * The ids of the anchors to work from again: those near the changed ranges, and every hypothesis that changed,
 * so that what was found from an anchor that is one no longer is closed.
 */
export function anchorsNear(
  anchors: readonly Hypothesis[],
  changes: Changes,
  ranges: Ranges,
): ReadonlySet<string> {
  const near = new Set(changes.keys());
  for (const anchor of anchors)
    if (meetsAny(ranges, rangeOf(anchor, 1))) near.add(anchor.id);
  return near;
}

/** Whether any of the ranges shares an event with the given one. */
export function meetsAny({ merged }: Ranges, [low, high]: Range): boolean {
  let first = 0;
  let last = merged.length;
  while (first < last) {
    const middle = (first + last) >> 1;
    if ((merged[middle] as Range)[1] < low) first = middle + 1;
    else last = middle;
  }
  const reached = merged[first];
  return reached !== undefined && reached[0] <= high;
}

/**
 * The hypotheses found from the anchors worked from again, and, closed, those found from them before that are no longer found.
 * `earlier` holds the builder's own hypotheses from before, and `anchorOf` names the anchor each was found from.
 */
export function rebuiltFrom<Derived extends Hypothesis>(
  found: ReadonlyMap<string, Derived>,
  earlier: readonly Derived[],
  anchorOf: (hypothesis: Derived) => string | undefined,
  near: ReadonlySet<string>,
): readonly Derived[] {
  const lost = earlier.flatMap((each) =>
    near.has(anchorOf(each) ?? "") && !found.has(each.id) && isLive(each)
      ? [{ ...each, status: "Closed" as const, reasons: [noLongerGiven] }]
      : [],
  );
  return [...found.values(), ...lost];
}

/** Why a hypothesis found from others is closed once they no longer give it. */
export const noLongerGiven: Reason = {
  condition:
    "What it was read from is no longer heard in a way that gives this reading.",
  isMet: false,
  isFinding: true,
  noteIds: [],
};

/** The events a span covers, with its end, widened by the given number of events on each side. */
function rangeOf(hypothesis: Hypothesis, margin: number): Range {
  return [
    hypothesis.start - margin,
    (hypothesis.end ?? Number.POSITIVE_INFINITY) + margin,
  ];
}

/**
 * For builders that follow chains of hypotheses, each beginning where the one before ends: the ids of the hypotheses
 * from which a chain may pass through or reach a hypothesis that changed, worked out by going back from each change, link by link,
 * through `leadingTo`, at most `longest` links. The links given and every hypothesis that changed are among them too.
 */
export function chainStartsNear<Link extends Hypothesis>(
  links: readonly Link[],
  leadingTo: (link: Link) => readonly Link[],
  changes: Changes,
  longest: number,
): ReadonlySet<string> {
  const near = new Set([...changes.keys(), ...links.map((each) => each.id)]);
  let current = links;
  for (let step = 0; step < longest && current.length > 0; step++) {
    // Several links may lead to the same one, which is followed back only once.
    const next: Link[] = [];
    for (const each of current.flatMap(leadingTo))
      if (!near.has(each.id)) {
        near.add(each.id);
        next.push(each);
      }
    current = next;
  }
  return near;
}

/** The versions before and after of the changed hypotheses that pass the test. */
export function changedVersions<Link extends Hypothesis>(
  changes: Changes,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  isLink: (hypothesis: Hypothesis) => hypothesis is Link,
): readonly Link[] {
  return [...changes].flatMap(([id, earlier]) =>
    [earlier, hypotheses.get(id)].filter(
      (each): each is Link => each !== undefined && isLink(each),
    ),
  );
}
