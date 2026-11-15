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
} from "#state/harmonicAnalysis/belief.ts";
import type { Placement } from "#state/page/harmonicAnalysis.ts";
import {
  type HeardAs,
  interpretationFollowed,
  membersHeard,
} from "#state/page/harmonicAnalysisInterpretations.ts";
import {
  alongsideFilter,
  placedInLane,
  rowCountsOf,
  shortfallsAt,
  shownAt,
} from "#state/page/harmonicAnalysisLanePlacement.ts";

export type Lane = Readonly<{
  layer: Layer;
  /** How many rows the lane keeps, the same at every event unless the bars shown need more. */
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
  /** Whether none of its rivals ranks ahead of it, or, where the analysis does not rank them, is better supported. */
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
 * The lanes after the given event. The Roman numerals lane shows the numerals of the keys and chords of the interpretation highlighted,
 * or of the most likely one when every reading is shown. With a hypothesis chosen, every bar says how it relates to that one,
 * and the chosen one is shown whatever its key and chord. Otherwise, the bars outside the interpretation highlighted are set aside.
 */
export function lanes(
  analysis: Analysis,
  eventIndex: number,
  chosenId: string | undefined,
  heardAs: HeardAs = EVERYTHING,
): readonly Lane[] {
  const key = [analysis, eventIndex, chosenId, heardAs] as const;
  if (latest?.key.every((each, index) => each === key[index]))
    return latest.lanes;
  const found = lanesWorkedOut(analysis, eventIndex, chosenId, heardAs);
  latest = { key, lanes: found };
  return found;
}

const EVERYTHING: HeardAs = { kind: "Everything" };

/** The lanes last worked out and what they were worked out for, since the page draws them again for the same event and choice. */
let latest:
  | Readonly<{ key: readonly unknown[]; lanes: readonly Lane[] }>
  | undefined;

function lanesWorkedOut(
  analysis: Analysis,
  eventIndex: number,
  chosenId: string | undefined,
  heardAs: HeardAs,
): readonly Lane[] {
  const beliefs = beliefsAt(analysis, eventIndex);
  const changes = new Map(
    changesAt(analysis, eventIndex).map((change) => [
      change.hypothesis.id,
      change.revision.kind,
    ]),
  );
  const memberIds = membersHeard(analysis, eventIndex, heardAs);
  const emphasisOf =
    emphasis(analysis, beliefs, chosenId) ??
    ((id: string): Emphasis =>
      memberIds === undefined || memberIds.has(id) ? "Plain" : "Aside");
  const isLeading = leaderFinder(analysis, eventIndex, beliefs);
  const isAlongside = alongsideFilter(
    analysis,
    interpretationFollowed(analysis, eventIndex, heardAs)?.memberIds,
    chosenId,
  );
  const shown = shownAt(analysis, eventIndex).filter(isAlongside);
  const rowCounts = rowCountsOf(analysis);
  return layers.map((layer) => {
    const placed = placedInLane(
      analysis,
      eventIndex,
      shown.filter((belief) => belief.hypothesis.layer === layer),
    );
    return {
      layer,
      rowCount: Math.max(
        rowCounts.get(layer) ?? 1,
        ...placed.map((bar) => bar.row + 1),
      ),
      bars: placed.map((bar) => ({
        ...bar,
        leads: isLeading(bar.belief),
        change: changes.get(bar.belief.hypothesis.id),
        emphasis: emphasisOf(bar.belief.hypothesis.id),
      })),
    };
  });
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
 * Whether a bar's hypothesis has no rival ahead of it, among the hypotheses proposed so far:
 * none closer to the best path of its layer, where the analysis ranks them, and none as close but better supported.
 */
function leaderFinder(
  analysis: Analysis,
  eventIndex: number,
  beliefs: readonly Belief[],
): (belief: Belief) => boolean {
  const numbering = numberingOf(analysis);
  const supports = new Float64Array(numbering.ids.length).fill(
    Number.NEGATIVE_INFINITY,
  );
  const shortfalls = new Float64Array(numbering.ids.length).fill(
    Number.POSITIVE_INFINITY,
  );
  for (const belief of beliefs) {
    const number = numbering.numberOf.get(belief.hypothesis.id);
    if (number !== undefined) supports[number] = belief.support;
  }
  for (const [id, shortfall] of shortfallsAt(analysis, eventIndex)) {
    const number = numbering.numberOf.get(id);
    if (number !== undefined) shortfalls[number] = shortfall;
  }
  return (belief) => {
    const number = numbering.numberOf.get(belief.hypothesis.id) ?? -1;
    const shortfall = shortfalls[number] ?? Number.POSITIVE_INFINITY;
    for (const rival of numbering.rivals[number] ?? []) {
      const rivalShortfall = shortfalls[rival] as number;
      if (rivalShortfall < shortfall) return false;
      if (
        rivalShortfall === shortfall &&
        (supports[rival] as number) > belief.support
      )
        return false;
    }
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
