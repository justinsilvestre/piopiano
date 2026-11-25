/**
 * What the analysis page draws beneath the score: one lane for each layer of hypotheses,
 * holding a bar for every hypothesis proposed so far, placed under the music it is about.
 */
import {
  type Analysis,
  dependentIdsAt,
  groundIdsAt,
  type Hypothesis,
  hypothesisOf,
  type Layer,
  layers,
  type RevisionKind,
  rivalIdsBy,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  isEndOf,
  noteEventCountOf,
} from "#state/harmonicAnalysis/analysisEnd.ts";
import {
  type Belief,
  beliefIn,
  changesAt,
  heardUntil,
} from "#state/harmonicAnalysis/belief.ts";
import type { Rank } from "#state/harmonicAnalysis/beliefRank.ts";
import {
  type BarPiece,
  barPiecesOf,
} from "#state/page/harmonicAnalysis/barPieces.ts";
import type { Line, Shown } from "#state/page/harmonicAnalysis/barsShown.ts";
import {
  barsWithGroupsAt,
  type ChordGroup,
} from "#state/page/harmonicAnalysis/chordGroupsShown.ts";
import { chordlessSpans } from "#state/page/harmonicAnalysis/chordless.ts";
import {
  type DroppedKey,
  withDroppedKeys,
} from "#state/page/harmonicAnalysis/droppedKeys.ts";
import type { Placement } from "#state/page/harmonicAnalysis/harmonicAnalysis.ts";
import { laneOf } from "#state/page/harmonicAnalysis/heldHarmony.ts";
import { interpretationFollowed } from "#state/page/harmonicAnalysis/interpretations.ts";
import {
  labelFormsOf,
  labelWidthOf,
} from "#state/page/harmonicAnalysis/labelForms.ts";
import {
  keyRankFinder,
  type Placed,
  placedLanes,
  rankShownFinder,
} from "#state/page/harmonicAnalysis/lanePlacement.ts";
import { leaderFinder } from "#state/page/harmonicAnalysis/leaders.ts";
import {
  marksPlaced,
  type PlacedMark,
} from "#state/page/harmonicAnalysis/markPlaces.ts";
import { marksOf } from "#state/page/harmonicAnalysis/marks.ts";
import {
  firstEventFrom,
  onsetsOf,
} from "#state/page/harmonicAnalysis/onsets.ts";
import { scoreStepOf } from "#state/page/harmonicAnalysis/scoreSteps.ts";
import type { Stretch } from "#state/page/harmonicAnalysis/stretch.ts";
import { type Tab, tabFinder } from "#state/page/harmonicAnalysis/tabs.ts";
import { type Tail, tailFinder } from "#state/page/harmonicAnalysis/tails.ts";
import type { TimeSpan } from "#state/page/harmonicAnalysis/timeSpans.ts";

export type Lane = Readonly<{
  layer: Layer;
  /** How many rows the lane keeps, the same at every event unless the bars shown need more. */
  rowCount: number;
  bars: readonly Bar[];
  /** The stretches of the music heard where the chords lane has no chord at all, in whole notes. Other lanes have none. */
  chordless: readonly TimeSpan[];
  /** The time up to which the music has been heard at the event, in whole notes. */
  heardUntil: number;
}>;

export type Bar = Readonly<{
  belief: Belief;
  /** The stretch of the passage the bar covers, in whole notes, ending no later than what has been heard. */
  start: number;
  end: number;
  /** Rows are counted from the top. Likelier hypotheses get the higher rows. */
  row: number;
  /** The readings whose bars this one is drawn joined to, as a tail is to its chord's bar; pointing at either outlines the other (see `linkedEmphasis.ts`). */
  joinedTo?: readonly string[];
  /** Where the bar is drawn as a lead-in to its chord's bar, as a chord heard from an earlier beat is, what it is named and what it says. */
  tail?: Tail;
  /** Where the bar is drawn as a tab joined to the underside of its key's bar, as a tonicization is, how the tab is drawn and what it says. */
  tab?: Tab;
  /** Whether the bar is drawn as a bracket right under the bars it takes in, which `joinedTo` names, as a held harmony is under the numerals of its chords. */
  isBracket?: boolean;
  /**
   * Whether the bar is a chord offered behind the chord it lies beneath, or a numeral of such a chord. It is drawn in its own lighter tint,
   * with a solid edge and plain type, so that it can be read beside the chord it lies beneath without being taken for a rival of it.
   */
  isBehind?: boolean;
  /**
   * Whether the bar's label keeps the key it names in every form, as a numeral the way of hearing followed does not take does where it names another key
   * than a numeral it takes over the same music, so that its short form is not read in that key.
   */
  keepsKey?: boolean;
  /** For a group or phrase that may begin elsewhere, a mark at each other beginning, on the bar's line; the marks are joined to the bar as a tail is. */
  marks?: readonly PlacedMark[];
  /** Whether the bar is a group closed by its cadence, ending with a firm edge in line with the end of the cadence's bar. */
  isClosed?: boolean;
  /** On the groups and phrases rows, which line the bar is drawn on, as the fold keeps the first lines (see `lines.ts`); other bars of those rows have none. */
  line?: Line;
  /** The time up to which the bar's row holds no other bar, so that a label too long for the bar may run on that far. */
  roomEnd: number;
  /**
   * Whether none of its rivals stands ahead of it: called likelier by its word, or called as likely and likelier or fitting its pattern better.
   * A key weighed by place leads where `keyRankFinder` ranks it most likely, a group of phrases where it belongs to the most likely way of hearing,
   * and a bracket where the way of hearing followed takes it.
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
  const memberIds = interpretationFollowed(
    analysis,
    eventIndex,
    chosenId,
  )?.memberIds;
  const rankOf = rankShownFinder(analysis, eventIndex, memberIds);
  const isLeading = leaderFinder(analysis, eventIndex, rankOf);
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
  const isOfferedBehind = offeredBehindFinder(analysis, eventIndex);
  const { shown, groups } = barsWithGroupsAt(
    analysis,
    eventIndex,
    memberIds,
    chosenId,
    stretch,
  );
  const emphasisOf = emphasis(
    analysis,
    eventIndex,
    chosenId,
    takenInByBrackets(analysis, eventIndex, shown),
  );
  const isFollowed = (belief: Belief) =>
    memberIds?.has(belief.hypothesis.id) ?? true;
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
  const placedByLane = placedLanes(analysis, eventIndex, (layer) =>
    layer === "Key"
      ? keys
      : shown.filter(({ belief }) => laneOf(belief.hypothesis) === layer),
  );
  return layers.map((layer) => {
    const placed = placedByLane.get(layer) ?? [];
    const tailDrawn = tailFinder(analysis, placed, (bar) => rankOf(bar.belief));
    const tabDrawn = tabFinder(analysis, placed);
    const keepsKey = keyKeptFinder(placed, isFollowed);
    return {
      layer,
      rowCount: Math.max(
        rowsKept.get(layer) ?? 1,
        ...placed.map((bar) => bar.row + 1),
      ),
      bars: placed.map(({ tailOf, tabOf, takesIn, beginnings, ...bar }) => ({
        ...bar,
        ...(beginnings === undefined
          ? {}
          : {
              marks: marksPlaced(
                marksOf(
                  analysis,
                  beginnings,
                  rankOf,
                  (id) => emphasisOf?.(id) ?? "Plain",
                ),
                bar,
                placed,
              ),
            }),
        ...joinedOf(tailOf, tailDrawn({ ...bar, tailOf })),
        ...tabJoinedOf(tabOf, tabDrawn({ ...bar, tabOf })),
        ...(takesIn ? { joinedTo: takesIn, isBracket: true } : {}),
        ...(tailOf === undefined && isOfferedBehind(bar.belief)
          ? { isBehind: true }
          : {}),
        ...(!isFollowed(bar.belief) && keepsKey(bar) ? { keepsKey: true } : {}),
        roomEnd: Math.min(
          analysis.length,
          ...placed
            .filter((other) => other.row === bar.row && other.start >= bar.end)
            .map((other) => other.start),
        ),
        leads:
          tabOf === undefined &&
          (takesIn !== undefined
            ? isFollowed(bar.belief)
            : (isKeyLeading(bar.belief) ??
              isGroupLeading(bar.belief) ??
              isLeading(bar.belief))),
        rank: rankOf(bar.belief),
        pieces: barPiecesOf(analysis, eventIndex, bar.belief, bar),
        change: changes.get(bar.belief.hypothesis.id),
        emphasis: emphasisOf?.(bar.belief.hypothesis.id) ?? "Plain",
        group: groupShown(groups.get(bar.belief.hypothesis.id), rankOf),
        dropped: droppedOf.get(bar.belief),
      })),
      chordless: layer === "Harmony" ? chordlessSpans(placed, heard) : [],
      heardUntil: heardUntil(analysis, eventIndex),
    };
  });
}

/** Finds whether a numeral's bar names another key than a numeral the way of hearing followed takes over part of the same music. */
function keyKeptFinder(
  placed: readonly Placed[],
  isFollowed: (belief: Belief) => boolean,
): (bar: Placed) => boolean {
  const keyOf = (bar: Placed) =>
    KEY_NAMED.exec(bar.belief.hypothesis.label)?.[0];
  const followed = placed.filter(
    (bar) =>
      bar.belief.hypothesis.layer === "Function" &&
      isFollowed(bar.belief) &&
      keyOf(bar) !== undefined,
  );
  return (bar) => {
    const key = keyOf(bar);
    return (
      key !== undefined &&
      followed.some(
        (other) =>
          other.start < bar.end &&
          bar.start < other.end &&
          keyOf(other) !== key,
      )
    );
  };
}

/** How a bar is joined to the bar of the reading it is drawn as a tail of, if it is drawn as one. */
function joinedOf(
  tailOf: string | undefined,
  tail: Tail | undefined,
): Pick<Bar, "joinedTo" | "tail"> {
  return tailOf === undefined || tail === undefined
    ? {}
    : { joinedTo: [tailOf], tail };
}

/** How a bar is joined to the bar of the key it is drawn as a tab of, if it is drawn as one. */
function tabJoinedOf(
  tabOf: string | undefined,
  tab: Tab | undefined,
): Pick<Bar, "joinedTo" | "tab"> {
  return tabOf === undefined || tab === undefined
    ? {}
    : { joinedTo: [tabOf], tab };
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
 * Where the key is to be kept, only the forms that name the key the label begins with are given, each also written without the space after the key.
 * Widths are estimated from the characters.
 */
export function labelFormsFor(
  hypothesis: Hypothesis,
  room: number,
  keepsKey = false,
): readonly string[] {
  const forms = keepsKey ? keyedFormsOf(hypothesis) : labelFormsOf(hypothesis);
  const fitting = forms.filter((form) => labelWidthOf(form) <= room);
  const shortest = forms.at(-1);
  return fitting.length === 0 &&
    hypothesis.layer === "Melody" &&
    shortest !== undefined
    ? [shortest]
    : fitting;
}

/** The forms of a label that name the key it begins with, from the widest down, with and without the space after the key. */
function keyedFormsOf(hypothesis: Hypothesis): readonly string[] {
  const key = KEY_NAMED.exec(hypothesis.label)?.[0];
  if (key === undefined) return labelFormsOf(hypothesis);
  const keyed = labelFormsOf(hypothesis).filter((form) => form.startsWith(key));
  const compact = keyed.map((form) => form.replace(key, key.trimEnd()));
  return [...new Set([...keyed, ...compact])].sort(
    (first, second) => labelWidthOf(second) - labelWidthOf(first),
  );
}

/** The key a numeral's label begins with, as in "C: " or "E♭m: ". */
const KEY_NAMED = /^[A-G][♯♭𝄪𝄫]*m?: /u;

/** The forms of the label of a group's bar, from the widest down, given the number of readings it holds. */
export function groupLabelFormsOf(count: number): readonly string[] {
  return [
    `${count} other readings of these notes`,
    `${count} others`,
    String(count),
  ];
}

/**
 * The horizontal position of a time on the score, in pixels: that of the first event at or after it.
 * A time after the last note begins takes the position of the score's step after the last note's, or the score's right edge.
 */
export function leftOf(
  analysis: Analysis,
  placement: Placement,
  time: number,
): number {
  const event = firstEventFrom(onsetsOf(analysis), time);
  return event < noteEventCountOf(analysis)
    ? (placement.lefts[scoreStepOf(analysis, event)] ?? placement.width)
    : afterLastNoteLeft(analysis, placement);
}

/** The horizontal position of an event's dot, in pixels: that of its step on the score, or past the last note for the end of the music. */
export function eventLeftOf(
  analysis: Analysis,
  placement: Placement,
  eventIndex: number,
): number | undefined {
  return isEndOf(analysis, eventIndex)
    ? afterLastNoteLeft(analysis, placement)
    : placement.lefts[scoreStepOf(analysis, eventIndex)];
}

/** The position of the score's step after the last note's, or the score's right edge. */
function afterLastNoteLeft(analysis: Analysis, placement: Placement): number {
  const last = scoreStepOf(analysis, noteEventCountOf(analysis) - 1);
  const lastLeft = placement.lefts[last] ?? 0;
  const after = placement.lefts[last + 1];
  return after !== undefined && after > lastLeft ? after : placement.width;
}

/**
 * How each bar relates to the chosen hypothesis, or nothing if none is chosen or the chosen one is not proposed yet.
 * A bracket and the readings it takes in support each other, given by the readings each bracket takes in.
 */
function emphasis(
  analysis: Analysis,
  eventIndex: number,
  chosenId: string | undefined,
  takenIn: ReadonlyMap<string, ReadonlySet<string>>,
): ((id: string) => Emphasis) | undefined {
  if (chosenId === undefined) return undefined;
  if (beliefIn(analysis, chosenId, eventIndex) === undefined) return undefined;
  const supporting = new Set([
    ...groundsOf(analysis, eventIndex, chosenId),
    ...dependentIdsAt(analysis, eventIndex, chosenId),
    ...(takenIn.get(chosenId) ?? []),
    ...[...takenIn].flatMap(([id, ids]) => (ids.has(chosenId) ? [id] : [])),
  ]);
  const rivals = new Set(rivalIdsBy(analysis, chosenId, eventIndex));
  return (id) => {
    if (id === chosenId) return "Chosen";
    if (supporting.has(id)) return "Supporting";
    return rivals.has(id) ? "Rival" : "Aside";
  };
}

/**
 * The readings each bracket shown takes in, by the bracket's id: the bars it is drawn under, what those rest on directly, as a numeral does on its chord,
 * and the tails of those, as of a chord heard from an earlier beat.
 */
function takenInByBrackets(
  analysis: Analysis,
  eventIndex: number,
  shown: readonly Shown[],
): ReadonlyMap<string, ReadonlySet<string>> {
  const takenInBy = ({ takesIn = [] }: Shown) => {
    const ids = new Set([
      ...takesIn,
      ...takesIn.flatMap((id) => groundIdsAt(analysis, eventIndex, id)),
    ]);
    for (const { belief, beneath, isTail } of shown)
      if (isTail && ids.has(beneath ?? "")) ids.add(belief.hypothesis.id);
    return ids;
  };
  return new Map(
    shown.flatMap((bracket) =>
      bracket.takesIn === undefined
        ? []
        : [[bracket.belief.hypothesis.id, takenInBy(bracket)]],
    ),
  );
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

/** Finds whether a reading is a chord offered behind another, or a Roman numeral of one. */
function offeredBehindFinder(
  analysis: Analysis,
  eventIndex: number,
): (belief: Belief) => boolean {
  const isChordBehind = (id: string) =>
    hypothesisOf(analysis, id)?.offeredBehind !== undefined;
  return ({ hypothesis }) =>
    hypothesis.offeredBehind !== undefined ||
    (hypothesis.layer === "Function" &&
      groundIdsAt(analysis, eventIndex, hypothesis.id).some(isChordBehind));
}
