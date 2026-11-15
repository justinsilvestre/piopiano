/**
 * What the analysis page draws beneath the score: one lane for each layer of hypotheses,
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
import { numberingOf } from "#state/harmonicAnalysis/analysisNumbering.ts";
import {
  type Belief,
  beliefsAt,
  changesAt,
  SET_ASIDE_BELOW,
  spanUntil,
} from "#state/harmonicAnalysis/belief.ts";
import type { Placement } from "#state/page/harmonicAnalysis.ts";
import { rowsOf } from "#state/page/harmonicAnalysisRows.ts";

export type Lane = Readonly<{
  layer: Layer;
  /** How many rows the lane's bars take up at the event. */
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
 * the interpretation being shown, and `Plain` otherwise.
 */
export type Emphasis = "Plain" | "Chosen" | "Supporting" | "Rival" | "Aside";

/**
 * The lanes after the given event. With a hypothesis chosen, every bar says how it relates to that one.
 * Otherwise, given the members of an interpretation of the whole passage, the bars outside the interpretation are set aside.
 */
export function lanes(
  analysis: Analysis,
  eventIndex: number,
  chosenId: string | undefined,
  memberIds: ReadonlySet<string> | undefined = undefined,
): readonly Lane[] {
  const key = [analysis, eventIndex, chosenId, memberIds] as const;
  if (latest?.key.every((each, index) => each === key[index]))
    return latest.lanes;
  const found = lanesWorkedOut(analysis, eventIndex, chosenId, memberIds);
  latest = { key, lanes: found };
  return found;
}

/** The lanes last worked out and what they were worked out for, since the page draws them again for the same event and choice. */
let latest:
  | Readonly<{ key: readonly unknown[]; lanes: readonly Lane[] }>
  | undefined;

function lanesWorkedOut(
  analysis: Analysis,
  eventIndex: number,
  chosenId: string | undefined,
  memberIds: ReadonlySet<string> | undefined,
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
  const isLeading = leaderFinder(analysis, beliefs);
  const shown = shownAt(analysis, eventIndex, beliefs);
  return layers.map((layer) => {
    const inLayer = shown
      .filter((belief) => belief.hypothesis.layer === layer)
      .sort((a, b) => b.support - a.support);
    const spans = inLayer.map((belief) => spanUntil(belief.span, until));
    const rows = rowsOf(onsetsOf(analysis), spans);
    const spanOf = (index: number) => spans[index] ?? { start: 0, end: 0 };
    return {
      layer,
      rowCount: Math.max(1, ...rows.map((row) => row + 1)),
      bars: inLayer.map((belief, index) => ({
        belief,
        ...spanOf(index),
        row: rows[index] ?? 0,
        leads: isLeading(belief),
        change: changes.get(belief.hypothesis.id),
        emphasis: emphasisOf(belief.hypothesis.id),
      })),
    };
  });
}

/**
 * The hypotheses that have bars at an event: those the notes have not ruled out, leaving out any whose support had already fallen away
 * at the event before, so that a hypothesis is struck through for one event before it goes.
 */
function shownAt(
  analysis: Analysis,
  eventIndex: number,
  beliefs: readonly Belief[],
): readonly Belief[] {
  const fallenBefore = new Set(
    eventIndex === 0
      ? []
      : beliefsAt(analysis, eventIndex - 1)
          .filter((belief) => belief.support < SET_ASIDE_BELOW)
          .map((belief) => belief.hypothesis.id),
  );
  return beliefs.filter(
    (belief) =>
      !belief.isRuledOut &&
      !(
        belief.support < SET_ASIDE_BELOW &&
        fallenBefore.has(belief.hypothesis.id)
      ),
  );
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

const onsetsByAnalysis = new WeakMap<Analysis, readonly number[]>();

function onsetsOf(analysis: Analysis): readonly number[] {
  const known = onsetsByAnalysis.get(analysis);
  if (known) return known;
  const onsets = analysis.events.map((event) => event.onset);
  onsetsByAnalysis.set(analysis, onsets);
  return onsets;
}

/** Whether a bar's hypothesis has no rival better supported, among the hypotheses proposed so far. */
function leaderFinder(
  analysis: Analysis,
  beliefs: readonly Belief[],
): (belief: Belief) => boolean {
  const numbering = numberingOf(analysis);
  const supports = new Float64Array(numbering.ids.length).fill(
    Number.NEGATIVE_INFINITY,
  );
  for (const belief of beliefs) {
    const number = numbering.numberOf.get(belief.hypothesis.id);
    if (number !== undefined) supports[number] = belief.support;
  }
  return (belief) => {
    const number = numbering.numberOf.get(belief.hypothesis.id) ?? -1;
    for (const rival of numbering.rivals[number] ?? [])
      if ((supports[rival] as number) > belief.support) return false;
    return true;
  };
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

/** How many rows of a lane are drawn together, so that blocks of rows out of view can be skipped. */
export const ROWS_PER_BLOCK = 10;

/** The lane's bars in blocks of rows, from the top, leaving out blocks with no bar. */
export function blocksOf(
  lane: Lane,
): readonly Readonly<{ index: number; bars: readonly Bar[] }>[] {
  const blocks = new Map<number, Bar[]>();
  for (const bar of lane.bars) {
    const index = Math.floor(bar.row / ROWS_PER_BLOCK);
    blocks.set(index, [...(blocks.get(index) ?? []), bar]);
  }
  return [...blocks]
    .sort(([a], [b]) => a - b)
    .map(([index, bars]) => ({ index, bars }));
}
