/**
 * What the analysis page draws beneath the score: one lane for each layer of interpretation,
 * holding a bar for every hypothesis proposed so far, placed under the music it is about.
 */
import {
  type Analysis,
  dependentIdsOf,
  hypothesisOf,
  type Layer,
  layers,
  type RevisionKind,
  rivalIdsOf,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  type Belief,
  beliefsAt,
  changesAt,
  spanUntil,
} from "#state/harmonicAnalysis/belief.ts";
import type { Placement } from "#state/page/harmonicAnalysis.ts";

export type Lane = Readonly<{
  layer: Layer;
  /** How many rows the lane needs at its fullest, at any event, so that its height never changes. */
  rowCount: number;
  bars: readonly Bar[];
}>;

export type Bar = Readonly<{
  belief: Belief;
  /** The stretch of the passage the bar covers, in whole notes, ending no later than what has been heard. */
  start: number;
  end: number;
  /** Rows are counted from the top. Better-supported hypotheses get the higher rows. */
  row: number;
  /** Whether none of its rivals is better supported. */
  leads: boolean;
  /** What the current event did to the hypothesis, if anything. */
  change: RevisionKind | undefined;
  emphasis: Emphasis;
}>;

/**
 * How a bar relates to the chosen hypothesis: `Supporting` if one depends on the other, `Rival` if they cannot both hold,
 * and `Aside` if they have nothing to do with each other. With no hypothesis chosen, a bar is `Aside` if it is left out of
 * the reading being shown, and `Plain` otherwise.
 */
export type Emphasis = "Plain" | "Chosen" | "Supporting" | "Rival" | "Aside";

/**
 * The lanes after the given event. With a hypothesis chosen, every bar says how it relates to that one.
 * Otherwise, given the members of a reading of the whole passage, the bars outside the reading are set aside.
 */
export function lanes(
  analysis: Analysis,
  eventIndex: number,
  chosenId: string | undefined,
  memberIds: ReadonlySet<string> | undefined = undefined,
): readonly Lane[] {
  const beliefs = beliefsAt(analysis, eventIndex);
  const until = heardUntil(analysis, eventIndex);
  const changes = new Map(
    changesAt(analysis, eventIndex).map((change) => [
      change.hypothesis.id,
      change.revision.kind,
    ]),
  );
  const emphasisOf =
    emphasis(analysis, beliefs, chosenId) ??
    ((id: string): Emphasis =>
      memberIds === undefined || memberIds.has(id) ? "Plain" : "Aside");
  const rowCounts = rowCountsOf(analysis);
  const supports = new Map(
    beliefs.map((belief) => [belief.hypothesis.id, belief.support]),
  );
  return layers.map((layer) => ({
    layer,
    rowCount: rowCounts.get(layer) ?? 1,
    bars: inRows(beliefs, layer, until).map(({ belief, row }) => ({
      belief,
      ...spanUntil(belief.span, until),
      row,
      leads: leads(analysis, supports, belief),
      change: changes.get(belief.hypothesis.id),
      emphasis: emphasisOf(belief.hypothesis.id),
    })),
  }));
}

/** The time up to which the passage has been heard at an event: the onset of the next event, or the end of the passage. */
export function heardUntil(analysis: Analysis, eventIndex: number): number {
  return analysis.events[eventIndex + 1]?.onset ?? analysis.length;
}

/** The horizontal position of a time on the score, in pixels: that of the first step at or after it, or the score's right edge. */
export function leftOf(
  analysis: Analysis,
  placement: Placement,
  time: number,
): number {
  const step = analysis.events.findIndex(
    (event) => event.onset >= time - TOLERANCE,
  );
  return placement.lefts[step] ?? placement.width;
}

const TOLERANCE = 1 / 1024;

/**
 * The bars of one layer with their rows: taking them from the best supported down, each gets the highest row it fits in.
 * A hypothesis the notes have ruled out gets no bar; it is listed in the details of its rivals instead.
 */
function inRows(
  beliefs: readonly Belief[],
  layer: Layer,
  until: number,
): { belief: Belief; row: number }[] {
  const placed: { belief: Belief; row: number }[] = [];
  const bySupport = beliefs
    .filter((belief) => belief.hypothesis.layer === layer && !belief.isRuledOut)
    .map((belief, order) => ({ belief, order }))
    .sort((a, b) => b.belief.support - a.belief.support || a.order - b.order);
  // Each row's spans, kept in order of their starts, so that a span can be checked against a row by a binary search.
  const rows: Readonly<{ start: number; end: number }>[][] = [];
  for (const { belief } of bySupport) {
    const span = spanUntil(belief.span, until);
    let row = rows.findIndex((spans) => !overlapsAny(spans, span));
    if (row < 0) row = rows.push([]) - 1;
    insertByStart(rows[row] as { start: number; end: number }[], span);
    placed.push({ belief, row });
  }
  return placed;
}

/** Whether the span overlaps any of the spans, which do not overlap one another and are in order of their starts. */
function overlapsAny(
  spans: readonly Readonly<{ start: number; end: number }>[],
  span: Readonly<{ start: number; end: number }>,
): boolean {
  const index = firstStartingAfter(spans, span.start);
  const before = spans[index - 1];
  const after = spans[index];
  return (
    (before !== undefined && overlap(before, span)) ||
    (after !== undefined && overlap(after, span))
  );
}

function insertByStart(
  spans: Readonly<{ start: number; end: number }>[],
  span: Readonly<{ start: number; end: number }>,
): void {
  spans.splice(firstStartingAfter(spans, span.start), 0, span);
}

/** The index of the first span starting after the time, by binary search. */
function firstStartingAfter(
  spans: readonly Readonly<{ start: number }>[],
  time: number,
): number {
  let low = 0;
  let high = spans.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((spans[middle]?.start ?? 0) <= time) low = middle + 1;
    else high = middle;
  }
  return low;
}

function overlap(
  a: Readonly<{ start: number; end: number }>,
  b: Readonly<{ start: number; end: number }>,
): boolean {
  return a.start < b.end - TOLERANCE && b.start < a.end - TOLERANCE;
}

function leads(
  analysis: Analysis,
  supports: ReadonlyMap<string, number>,
  belief: Belief,
): boolean {
  return rivalIdsOf(analysis, belief.hypothesis.id).every(
    (id) => (supports.get(id) ?? Number.NEGATIVE_INFINITY) <= belief.support,
  );
}

/** How each bar relates to the chosen hypothesis, or nothing if none is chosen or the chosen one is not proposed yet. */
function emphasis(
  analysis: Analysis,
  beliefs: readonly Belief[],
  chosenId: string | undefined,
): ((id: string) => Emphasis) | undefined {
  const isProposed = beliefs.some(
    (belief) => belief.hypothesis.id === chosenId,
  );
  if (chosenId === undefined || !isProposed) return undefined;
  const supporting = new Set([
    ...groundsOf(analysis, chosenId),
    ...dependentIdsOf(analysis, chosenId),
  ]);
  const rivals = new Set(rivalIdsOf(analysis, chosenId));
  return (id) => {
    if (id === chosenId) return "Chosen";
    if (supporting.has(id)) return "Supporting";
    return rivals.has(id) ? "Rival" : "Aside";
  };
}

/** Everything a hypothesis takes for granted, directly or through the hypotheses it depends on. */
function groundsOf(analysis: Analysis, id: string): readonly string[] {
  const direct = hypothesisOf(analysis, id)?.dependsOn ?? [];
  return [...direct, ...direct.flatMap((each) => groundsOf(analysis, each))];
}

const rowCountsByAnalysis = new WeakMap<Analysis, ReadonlyMap<Layer, number>>();

/** The most rows each layer needs at any event. The result is kept, since it is the same every time for an analysis. */
function rowCountsOf(analysis: Analysis): ReadonlyMap<Layer, number> {
  const known = rowCountsByAnalysis.get(analysis);
  if (known) return known;
  const counts = new Map<Layer, number>();
  analysis.events.forEach((_, eventIndex) => {
    const beliefs = beliefsAt(analysis, eventIndex);
    const until = heardUntil(analysis, eventIndex);
    for (const layer of layers) {
      const rows = inRows(beliefs, layer, until).map(({ row }) => row + 1);
      counts.set(layer, Math.max(counts.get(layer) ?? 1, ...rows));
    }
  });
  rowCountsByAnalysis.set(analysis, counts);
  return counts;
}
