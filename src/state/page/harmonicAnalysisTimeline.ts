/**
 * What the analysis page draws beneath the score: one lane for each layer of interpretation,
 * holding a bar for every hypothesis proposed so far about the music in view, placed under the music it is about.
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
  beliefOf,
  beliefsAmong,
  beliefsWithin,
  changesAt,
  spanUntil,
} from "#state/harmonicAnalysis/belief.ts";
import { TOLERANCE } from "#state/harmonicAnalysis/position.ts";

export type Lane = Readonly<{
  layer: Layer;
  /** How many rows the lane needs at its fullest while the cursor is in the music in view, so that its height stays the same there. */
  rowCount: number;
  bars: readonly Bar[];
}>;

export type Bar = Readonly<{
  belief: Belief;
  /** The part of the music in view that the bar covers, in whole notes, ending no later than what has been heard. */
  start: number;
  end: number;
  /** Whether the hypothesis's span begins before the music in view, or runs on after it. */
  startsEarlier: boolean;
  endsLater: boolean;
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

/** The latest event heard, and the stretch of the music that is drawn, in whole notes. */
export type View = Readonly<{
  eventIndex: number;
  span: Readonly<{ start: number; end: number }>;
}>;

/**
 * The lanes for the music in view after the given event. With a hypothesis chosen, every bar says how it relates to that one.
 * Otherwise, given the members of a reading, the bars outside the reading are set aside.
 */
export function lanes(
  analysis: Analysis,
  view: View,
  chosenId: string | undefined,
  memberIds: ReadonlySet<string> | undefined = undefined,
): readonly Lane[] {
  const { eventIndex } = view;
  const beliefs = beliefsInView(analysis, view);
  const changes = new Map(
    changesAt(analysis, eventIndex).map((change) => [
      change.hypothesis.id,
      change.revision.kind,
    ]),
  );
  const emphasisOf =
    emphasis(analysis, eventIndex, chosenId) ??
    (({ hypothesis }: Belief): Emphasis =>
      memberIds === undefined || memberIds.has(hypothesis.id)
        ? "Plain"
        : "Aside");
  const rowCounts = rowCountsOf(analysis, view.span);
  return layers.map((layer) => {
    const rows = inRows(beliefs, layer);
    return {
      layer,
      rowCount: Math.max(
        rowCounts.get(layer) ?? 1,
        ...rows.map(({ row }) => row + 1),
      ),
      bars: rows.map(({ belief, row, shown }) => ({
        belief,
        start: Math.max(shown.start, view.span.start),
        end: Math.min(shown.end, view.span.end),
        startsEarlier: shown.start < view.span.start - TOLERANCE,
        endsLater: shown.end > view.span.end + TOLERANCE,
        row,
        leads: leads(analysis, eventIndex, belief),
        change: changes.get(belief.hypothesis.id),
        emphasis: emphasisOf(belief),
      })),
    };
  });
}

/** The time up to which the music has been heard at an event: the onset of the next event, or the end of the music. */
export function heardUntil(analysis: Analysis, eventIndex: number): number {
  return analysis.events[eventIndex + 1]?.onset ?? analysis.length;
}

/** The positions of the first event in a stretch of the music and of the first event after it. */
export function eventsWithin(
  analysis: Analysis,
  span: Readonly<{ start: number; end: number }>,
): readonly [first: number, end: number] {
  return [
    firstEventFrom(analysis, span.start - TOLERANCE),
    firstEventFrom(analysis, span.end - TOLERANCE),
  ];
}

/** The position of the first event at or after a time, or the number of events if there is none. */
function firstEventFrom(analysis: Analysis, time: number): number {
  let low = 0;
  let high = analysis.events.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if ((analysis.events[middle]?.onset ?? 0) >= time) high = middle;
    else low = middle + 1;
  }
  return low;
}

type Shown = Readonly<{
  belief: Belief;
  /** The belief's span as far as the music has been heard. */
  shown: Readonly<{ start: number; end: number }>;
}>;

/** The hypotheses proposed so far whose spans, as far as the music has been heard, lie at least partly in view. */
function beliefsInView(analysis: Analysis, view: View): readonly Shown[] {
  return shownIn(
    analysis,
    view,
    beliefsWithin(analysis, view.eventIndex, view.span),
  );
}

/** Of the given beliefs, those whose spans lie at least partly in view as far as the music has been heard. */
function shownIn(
  analysis: Analysis,
  view: View,
  beliefs: readonly Belief[],
): readonly Shown[] {
  const until = heardUntil(analysis, view.eventIndex);
  return beliefs
    .map((belief) => ({ belief, shown: spanUntil(belief.span, until) }))
    .filter(({ shown }) => overlap(shown, view.span));
}

/** The bars of one layer with their rows: taking them from the best supported down, each gets the highest row it fits in. */
function inRows(
  beliefs: readonly Shown[],
  layer: Layer,
): (Shown & { row: number })[] {
  const rows: Shown["shown"][][] = [];
  return beliefs
    .filter(({ belief }) => belief.hypothesis.layer === layer)
    .map((each, order) => ({ each, order }))
    .sort(
      (a, b) =>
        b.each.belief.support - a.each.belief.support || a.order - b.order,
    )
    .map(({ each }) => {
      let row = 0;
      while (rows[row]?.some((taken) => overlap(taken, each.shown))) row += 1;
      rows[row] = [...(rows[row] ?? []), each.shown];
      return { ...each, row };
    });
}

function overlap(
  a: Readonly<{ start: number; end: number }>,
  b: Readonly<{ start: number; end: number }>,
): boolean {
  return a.start < b.end - TOLERANCE && b.start < a.end - TOLERANCE;
}

function leads(
  analysis: Analysis,
  eventIndex: number,
  belief: Belief,
): boolean {
  return rivalIdsOf(analysis, belief.hypothesis.id).every(
    (id) =>
      (beliefOf(analysis, id, eventIndex)?.support ?? 0) <= belief.support,
  );
}

/** How each bar relates to the chosen hypothesis, or nothing if none is chosen or the chosen one is not proposed yet. */
function emphasis(
  analysis: Analysis,
  eventIndex: number,
  chosenId: string | undefined,
): ((belief: Belief) => Emphasis) | undefined {
  if (chosenId === undefined) return undefined;
  if (beliefOf(analysis, chosenId, eventIndex) === undefined) return undefined;
  const supporting = new Set([
    ...groundsOf(analysis, chosenId),
    ...dependentIdsOf(analysis, chosenId),
  ]);
  const rivals = new Set(rivalIdsOf(analysis, chosenId));
  return ({ hypothesis: { id } }) => {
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

const rowCountsByAnalysis = new WeakMap<
  Analysis,
  Map<string, ReadonlyMap<Layer, number>>
>();

/**
 * The most rows each layer needs at any event that lies in a stretch of the music.
 * The result is kept, since it is the same every time for an analysis and a stretch.
 */
function rowCountsOf(
  analysis: Analysis,
  span: View["span"],
): ReadonlyMap<Layer, number> {
  const byStretch = rowCountsByAnalysis.get(analysis) ?? new Map();
  rowCountsByAnalysis.set(analysis, byStretch);
  const key = `${span.start} ${span.end}`;
  const known = byStretch.get(key);
  if (known) return known;
  const counts = new Map<Layer, number>();
  const [first, end] = eventsWithin(analysis, span);
  // Every hypothesis in view at some event of the stretch has been proposed by its last event.
  const ids = beliefsWithin(analysis, end - 1, span).map(
    (belief) => belief.hypothesis.id,
  );
  for (let eventIndex = first; eventIndex < end; eventIndex++) {
    const view = { eventIndex, span };
    const beliefs = shownIn(
      analysis,
      view,
      beliefsAmong(analysis, ids, eventIndex),
    );
    for (const layer of layers) {
      const rows = inRows(beliefs, layer).map(({ row }) => row + 1);
      counts.set(layer, Math.max(counts.get(layer) ?? 1, ...rows));
    }
  }
  byStretch.set(key, counts);
  return counts;
}
