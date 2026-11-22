/**
 * What the analysis page draws beneath the score: one lane for each layer of hypotheses,
 * holding a bar for every hypothesis proposed so far, placed under the music it is about.
 */
import {
  type Analysis,
  dependentIdsAt,
  groundIdsAt,
  type Hypothesis,
  type Layer,
  layers,
  type RevisionKind,
  rivalIdsBy,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  type Belief,
  beliefIn,
  changesAt,
  compareByLikelihood,
  heardUntil,
} from "#state/harmonicAnalysis/belief.ts";
import type { Rank } from "#state/harmonicAnalysis/beliefRank.ts";
import type { Placement } from "#state/page/harmonicAnalysis.ts";
import {
  type BarPiece,
  barPiecesOf,
} from "#state/page/harmonicAnalysisBarPieces.ts";
import {
  barsWithGroupsAt,
  type ChordGroup,
} from "#state/page/harmonicAnalysisChordGroupsShown.ts";
import { chordlessSpans } from "#state/page/harmonicAnalysisChordless.ts";
import {
  type DroppedKey,
  withDroppedKeys,
} from "#state/page/harmonicAnalysisDroppedKeys.ts";
import { interpretationFollowed } from "#state/page/harmonicAnalysisInterpretations.ts";
import { labelFormsOf } from "#state/page/harmonicAnalysisLabelForms.ts";
import {
  keyRankFinder,
  placedInLane,
  rankShownFinder,
} from "#state/page/harmonicAnalysisLanePlacement.ts";
import {
  firstEventFrom,
  onsetsOf,
} from "#state/page/harmonicAnalysisOnsets.ts";
import { scoreStepOf } from "#state/page/harmonicAnalysisScoreSteps.ts";
import type { Stretch } from "#state/page/harmonicAnalysisStretch.ts";
import type { TimeSpan } from "#state/page/harmonicAnalysisTimeSpans.ts";

export type Lane = Readonly<{
  layer: Layer;
  /** How many rows the lane keeps, the same at every event unless the bars shown need more. */
  rowCount: number;
  bars: readonly Bar[];
  /** The stretches of the music heard where the chords lane has no chord at all, in whole notes. Other lanes have none. */
  chordless: readonly TimeSpan[];
}>;

export type Bar = Readonly<{
  belief: Belief;
  /** The stretch of the passage the bar covers, in whole notes, ending no later than what has been heard. */
  start: number;
  end: number;
  /** Rows are counted from the top. Likelier hypotheses get the higher rows. */
  row: number;
  /** Whether the bar covers only the stretch before the bar above it begins, leading into it, as a chord heard from an earlier beat does. */
  isLeadIn?: boolean;
  /** The time up to which the bar's row holds no other bar, so that a label too long for the bar may run on that far. */
  roomEnd: number;
  /**
   * Whether none of its rivals is likelier, or is as likely and fits its pattern better.
   * A key weighed by place leads where `keyRankFinder` ranks it most likely, and a group of phrases where it belongs to the most likely way of hearing.
   */
  leads: boolean;
  /** How the hypothesis stands next to the others where it was last heard, for the word that says how likely it is. */
  rank: Rank;
  /** The pieces the bar is drawn in where its hypothesis stands differently along it, as a key may; otherwise the bar is drawn whole. */
  pieces: readonly BarPiece[] | undefined;
  /** What the current event did to the hypothesis, if anything. */
  change: RevisionKind | undefined;
  emphasis: Emphasis;
  /** The rival readings of the same notes the bar stands for, where it stands for a group of them rather than one reading. */
  group: GroupShown | undefined;
  /** Where the bar is only a trace of a key offered earlier and dropped since, what the trace says. */
  dropped: DroppedKey | undefined;
}>;

/** A group of rival readings of the same notes, from the likeliest down, each with how it differs from the chords heard. */
export type GroupShown = Readonly<{
  id: string;
  readings: readonly Readonly<{
    belief: Belief;
    difference: string;
    /** Whether the reading is drawn struck through, as a bar of its own would be. */
    isSetAside: boolean;
  }>[];
}>;

/**
 * How a bar relates to the chosen hypothesis: `Supporting` if one depends on the other, `Rival` if they cannot both hold,
 * and `Aside` if they have nothing to do with each other. With no hypothesis chosen, every bar is `Plain`.
 */
export type Emphasis = "Plain" | "Chosen" | "Supporting" | "Rival" | "Aside";

/**
 * The lanes after the given event, with the bars that reach into the stretch where one is given. The Roman numerals and chords lanes show the numerals and chords of the interpretation followed
 * (see `interpretationFollowed`). With a hypothesis chosen, every bar says how it relates to that one,
 * and the chosen one is shown whatever its key and chord.
 */
export function lanes(
  analysis: Analysis,
  eventIndex: number,
  chosenId: string | undefined,
  rowsKept: ReadonlyMap<Layer, number>,
  stretch?: Stretch,
): readonly Lane[] {
  const key = [analysis, eventIndex, chosenId, rowsKept, stretch] as const;
  if (latest?.key.every((each, index) => each === key[index]))
    return latest.lanes;
  const found = lanesWorkedOut(
    analysis,
    eventIndex,
    chosenId,
    rowsKept,
    stretch,
  );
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
  rowsKept: ReadonlyMap<Layer, number>,
  stretch: Stretch | undefined,
): readonly Lane[] {
  const changes = new Map(
    changesAt(analysis, eventIndex).map((change) => [
      change.hypothesis.id,
      change.revision.kind,
    ]),
  );
  const emphasisOf = emphasis(analysis, eventIndex, chosenId);
  const isLeading = leaderFinder(analysis, eventIndex);
  const memberIds = interpretationFollowed(
    analysis,
    eventIndex,
    chosenId,
  )?.memberIds;
  const rankOf = rankShownFinder(analysis, eventIndex, memberIds);
  const keyRankOf = keyRankFinder(analysis, eventIndex);
  const isKeyLeading = (belief: Belief) => {
    const rank = keyRankOf(belief);
    return rank === undefined ? undefined : rank === "MostLikely";
  };
  /** A group of phrases leads where it belongs to the most likely way of hearing, as its word says, since groups equally likely by their own numbers often compete. */
  const isGroupLeading = (belief: Belief) =>
    belief.hypothesis.layer === "Group"
      ? rankOf(belief) === "MostLikely"
      : undefined;
  const { shown, groups } = barsWithGroupsAt(
    analysis,
    eventIndex,
    memberIds,
    chosenId,
    stretch,
  );
  const keys = withDroppedKeys(
    analysis,
    eventIndex,
    shown.filter(({ belief }) => belief.hypothesis.layer === "Key"),
    stretch,
  );
  const droppedOf = new Map(
    keys.flatMap(({ belief, dropped }) => (dropped ? [[belief, dropped]] : [])),
  );
  const heard = {
    start: stretch?.start ?? 0,
    end: Math.min(
      heardUntil(analysis, eventIndex),
      stretch?.end ?? Number.POSITIVE_INFINITY,
    ),
  };
  return layers.map((layer) => {
    const placed = placedInLane(
      analysis,
      eventIndex,
      layer === "Key"
        ? keys
        : shown.filter(({ belief }) => belief.hypothesis.layer === layer),
    );
    return {
      layer,
      rowCount: Math.max(
        rowsKept.get(layer) ?? 1,
        ...placed.map((bar) => bar.row + 1),
      ),
      bars: placed.map((bar) => ({
        ...bar,
        roomEnd: Math.min(
          analysis.length,
          ...placed
            .filter((other) => other.row === bar.row && other.start >= bar.end)
            .map((other) => other.start),
        ),
        leads:
          isKeyLeading(bar.belief) ??
          isGroupLeading(bar.belief) ??
          isLeading(bar.belief),
        rank: rankOf(bar.belief),
        pieces: barPiecesOf(analysis, eventIndex, bar.belief, bar),
        change: changes.get(bar.belief.hypothesis.id),
        emphasis: emphasisOf?.(bar.belief.hypothesis.id) ?? "Plain",
        group: groupShown(groups.get(bar.belief.hypothesis.id), rankOf),
        dropped: droppedOf.get(bar.belief),
      })),
      chordless: layer === "Harmony" ? chordlessSpans(placed, heard) : [],
    };
  });
}

function groupShown(
  group: ChordGroup | undefined,
  rankOf: (belief: Belief) => Rank,
): GroupShown | undefined {
  return (
    group && {
      id: group.id,
      readings: group.readings.map((reading) => ({
        ...reading,
        isSetAside:
          reading.belief.standing !== "Live" ||
          rankOf(reading.belief) === "SetAside",
      })),
    }
  );
}

/**
 * The forms of a hypothesis's label that fit on its bar, the longest first, given the room for them in pixels, or none.
 * A note's role in the notes row is a letter or two under a single note, so it keeps its shortest form where none fits.
 * Widths are estimated from the characters.
 */
export function labelFormsFor(
  hypothesis: Hypothesis,
  room: number,
): readonly string[] {
  const forms = labelFormsOf(hypothesis);
  const fitting = forms.filter((form) => labelWidthOf(form) <= room);
  const shortest = forms.at(-1);
  return fitting.length === 0 &&
    hypothesis.layer === "Melody" &&
    shortest !== undefined
    ? [shortest]
    : fitting;
}

/** The label of a group's bar, given the number of readings it holds and the room for it in pixels: the longest form that fits, or none. */
export function groupLabelFor(count: number, room: number): string {
  const forms = [
    `${count} other readings of these notes`,
    `${count} others`,
    String(count),
  ];
  return forms.find((form) => labelWidthOf(form) <= room) ?? "";
}

/**
 * The width a label takes on a bar, in pixels, estimated from its characters: letters such as "i" and "l", punctuation and spaces
 * take about half the room of a lowercase letter, the small figures of a numeral a little more than that,
 * capitals a little more than a lowercase letter, and "m" and "w" more again.
 */
export function labelWidthOf(label: string): number {
  const shares = [...label].map(
    (character) =>
      CHARACTER_SHARES.find(([pattern]) => pattern.test(character))?.[1] ?? 1,
  );
  const characters = shares.reduce((sum, share) => sum + share, 0);
  return characters * CHARACTER_WIDTH + LABEL_MARGIN;
}

/** The width of a lowercase letter of a bar's label, and a margin beside the label, in pixels, measured from the labels the analysis screen draws. */
const CHARACTER_WIDTH = 6.8;
const LABEL_MARGIN = 2;
/** The share of a lowercase letter's width that other characters take. */
const CHARACTER_SHARES: readonly (readonly [RegExp, number])[] = [
  [/[iIl:.,/ °]/, 0.5],
  [/[⁰-₟¹²³]/u, 0.7],
  [/[mwMW]/, 1.4],
  [/[A-Z]/, 1.15],
];

/**
 * The horizontal position of a time on the score, in pixels: that of the first event at or after it.
 * A time after the last event takes the position of the score's step after the last event's, or the score's right edge.
 */
export function leftOf(
  analysis: Analysis,
  placement: Placement,
  time: number,
): number {
  const onsets = onsetsOf(analysis);
  const event = firstEventFrom(onsets, time);
  if (event < onsets.length)
    return placement.lefts[scoreStepOf(analysis, event)] ?? placement.width;
  const last = scoreStepOf(analysis, onsets.length - 1);
  const lastLeft = placement.lefts[last] ?? 0;
  const after = placement.lefts[last + 1];
  return after !== undefined && after > lastLeft ? after : placement.width;
}

/** Whether a bar's hypothesis has no rival ahead of it among the hypotheses proposed by the event: none likelier, and none as likely that fits its pattern better. */
function leaderFinder(
  analysis: Analysis,
  eventIndex: number,
): (belief: Belief) => boolean {
  return (belief) =>
    rivalIdsBy(analysis, belief.hypothesis.id, eventIndex).every((id) => {
      const rival = beliefIn(analysis, id, eventIndex);
      return rival === undefined || compareByLikelihood(rival, belief) >= 0;
    });
}

/** How each bar relates to the chosen hypothesis, or nothing if none is chosen or the chosen one is not proposed yet. */
function emphasis(
  analysis: Analysis,
  eventIndex: number,
  chosenId: string | undefined,
): ((id: string) => Emphasis) | undefined {
  if (chosenId === undefined) return undefined;
  if (beliefIn(analysis, chosenId, eventIndex) === undefined) return undefined;
  const supporting = new Set([
    ...groundsOf(analysis, eventIndex, chosenId),
    ...dependentIdsAt(analysis, eventIndex, chosenId),
  ]);
  const rivals = new Set(rivalIdsBy(analysis, chosenId, eventIndex));
  return (id) => {
    if (id === chosenId) return "Chosen";
    if (supporting.has(id)) return "Supporting";
    return rivals.has(id) ? "Rival" : "Aside";
  };
}

/** Everything a hypothesis takes for granted after the event, directly or through the hypotheses it depends on. */
function groundsOf(
  analysis: Analysis,
  eventIndex: number,
  id: string,
): readonly string[] {
  const direct = groundIdsAt(analysis, eventIndex, id);
  return [
    ...direct,
    ...direct.flatMap((each) => groundsOf(analysis, eventIndex, each)),
  ];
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
