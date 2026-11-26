/**
 * The row of each bar under the score at an event, and how many rows each lane keeps so that its height
 * stays the same at every event while the same hypothesis is chosen. Which hypotheses have bars is in `barsShown.ts`.
 */
import { type Comparable, compare, sortBy } from "#core/compare.ts";
import {
  type Analysis,
  groundIdsAt,
  hypothesisOf,
  type Layer,
  layers,
  likelihoodsAt,
  rankingsAt,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  type Belief,
  compareByLikelihood,
  heardUntil,
  spanUntil,
} from "#state/harmonicAnalysis/belief.ts";
import {
  keyRanksByPlace,
  type Rank,
  rankFinder,
} from "#state/harmonicAnalysis/beliefRank.ts";
import {
  FILTERED_LAYERS,
  type Line,
  READINGS_BESIDE_A_NUMERAL,
  type Shown,
} from "#state/page/harmonicAnalysis/barsShown.ts";
import { bassesDrawnAt } from "#state/page/harmonicAnalysis/bassDrawn.ts";
import { isBassReading } from "#state/page/harmonicAnalysis/bassNotes.ts";
import { barsWithGroupsAt } from "#state/page/harmonicAnalysis/chordGroupsShown.ts";
import {
  copyOrderFinder,
  isCopy,
} from "#state/page/harmonicAnalysis/copyOrder.ts";
import { withDroppedKeys } from "#state/page/harmonicAnalysis/droppedKeys.ts";
import { laneOf } from "#state/page/harmonicAnalysis/heldHarmony.ts";
import { interpretationFollowed } from "#state/page/harmonicAnalysis/interpretations.ts";
import { linesOf, rowsByLine } from "#state/page/harmonicAnalysis/lineRows.ts";
import { onsetsOf } from "#state/page/harmonicAnalysis/onsets.ts";
import { rowsOf, stackedRowsOf } from "#state/page/harmonicAnalysis/rows.ts";
import type { Stretch } from "#state/page/harmonicAnalysis/stretch.ts";
import { withTabsBeneathKeys } from "#state/page/harmonicAnalysis/tabs.ts";

export type Placed = Readonly<{
  belief: Belief;
  /** The stretch of the passage the bar covers, in whole notes, ending no later than what has been heard. */
  start: number;
  end: number;
  /** Rows are counted from the top. */
  row: number;
  /** For a bar drawn as a tail over only the stretch before the bar above it begins, the id of that bar's reading (see `tails.ts`). */
  tailOf?: string;
  /** For a bar drawn as a tab joined to the underside of the bar above it, the id of that bar's reading (see `tabs.ts`). */
  tabOf?: string;
  /** For a bar drawn as a bracket, the readings whose bars it takes in (see `Shown`). */
  takesIn?: readonly string[];
  /** For a group or phrase, the same reading from other beginnings, drawn as marks on its line (see `Shown`). */
  beginnings?: readonly Belief[];
  /** Whether the bar is a group closed by its cadence, with a firm edge at the cadence's end. */
  isClosed?: boolean;
  /** For a bar of the groups or phrases row, the line it is drawn on (see `Shown`). */
  line?: Line;
}>;

/** Where bars with no line come, after every line. */
const NO_LINE = 5;

/**
 * The bars of one lane at an event, each in the highest row where it overlaps none above it, or in the key row beneath every likelier bar it overlaps. Voices come in their order on the score, the melody first.
 * Within a voice, and in the other lanes, readings come from the likeliest down, keys as `keyRankFinder` ranks them and groups of phrases by the rank they are shown with,
 * so that the key preferred at the latest note lies on top even where another began earlier. In the numerals lane, readings of one chord come before readings
 * of several (see `groupOrderFinder`), so that a second reading of a chord lies next to its numeral. Of readings equally likely, those that stand on their own
 * come before those that rest on a reading of the same lane, so that a phrase lies above its parts, and a key above the change of key that explains it.
 * A bar drawn beneath another, as a chord offered behind the preferred chord is, follows that one and lies in a row below it.
 * In the chords lane, chords offered behind one chord come with the least usual last, and otherwise in the order they begin and were offered,
 * so that a folded row hides the least usual first and each keeps its row as later ones come and go (see `inSteadyOrder`).
 * Where the row of each chord in the chords lane is given, a reading of one chord in the numerals lane lies in its chord's row or the first free row below it,
 * so that each numeral lies in line with its chord and keeps its row while its chord keeps its own.
 * These readings are placed before those with no chord's row, such as a cadential six-four, which lie in the rows left free (see `withChordRowsFirst`).
 * A tonicization is not ranked among the keys: it follows the bar of its key as a tab, and the keys after that bar lie beneath it.
 * A bracket follows the last of the bars it takes in, lies in a row below them, and reaches from the start of the first to the end of the last.
 * In the groups and phrases rows, each line lies in a row of its own, in order, and every bar with no line lies beneath them (see `lines.ts`).
 * Traces of dropped keys lie in rows of their own beneath the rest.
 */
export function placedInLane(
  analysis: Analysis,
  eventIndex: number,
  shown: readonly Shown[],
  chordRowOf?: (belief: Belief) => number | undefined,
): readonly Placed[] {
  const until = heardUntil(analysis, eventIndex);
  const keyOrderOf = keyOrderFinder(analysis, eventIndex);
  const groupOrderOf = groupOrderFinder(analysis, eventIndex);
  const takenSpanOf = takenSpanFinder(analysis, eventIndex, until);
  const sorted = withTabsBeneathKeys(analysis, shown)
    .filter((each) => each.dropped === undefined)
    .sort(
      (a, b) =>
        (a.line ?? NO_LINE) - (b.line ?? NO_LINE) ||
        keyOrderOf(a.belief) - keyOrderOf(b.belief) ||
        groupOrderOf(a.belief) - groupOrderOf(b.belief) ||
        compareByLikelihood(a.belief, b.belief) ||
        Number(a.isDerived) - Number(b.isDerived),
    );
  const isChordsLane = shown.some(
    ({ belief }) => laneOf(belief.hypothesis) === "Harmony",
  );
  const ordered = isChordsLane
    ? inSteadyOrder(analysis, eventIndex, withBracketsBeneath(sorted, true))
    : withEachBeneathItsBar(withBracketsBeneath(sorted, false));
  const inOrder = withBracketSpans(
    withNumeralTailsLast(ordered).flatMap((each) => {
      const span = takenSpanOf(each.belief, spanUntil(each.belief.span, until));
      return span === undefined ? [] : [{ ...each, span }];
    }),
  );
  const taken =
    chordRowOf === undefined
      ? inOrder
      : withChordRowsFirst(analysis, eventIndex, inOrder, chordRowOf);
  const ranked = taken.map((each) => each.belief);
  const spans = taken.map((each) => each.span);
  const indexOf = new Map(
    ranked.map((belief, index) => [belief.hypothesis.id, index]),
  );
  const beneathOf = taken.map((each) => indexOf.get(each.beneath ?? ""));
  const rows = ranked.some((belief) => belief.hypothesis.layer === "Key")
    ? stackedRowsOf(spans)
    : chordRowOf !== undefined
      ? rowsOf(
          onsetsOf(analysis),
          spans,
          beneathOf,
          taken.map((each) =>
            each.isTail ? undefined : chordRowOf(each.belief),
          ),
        )
      : rowsByLine(
          onsetsOf(analysis),
          ranked.map((belief, index) =>
            withRoomForName(analysis, belief, spans[index] ?? NO_SPAN),
          ),
          beneathOf,
          taken.map((each) => each.line),
        );
  const placed = ranked.map((belief, index) => ({
    belief,
    ...(spans[index] ?? NO_SPAN),
    row: rows[index] ?? 0,
    ...(taken[index]?.isTail ? { tailOf: taken[index]?.beneath } : {}),
    ...(taken[index]?.isTab ? { tabOf: taken[index]?.beneath } : {}),
    ...(taken[index]?.takesIn ? { takesIn: taken[index]?.takesIn } : {}),
    ...(taken[index]?.beginnings
      ? { beginnings: taken[index]?.beginnings }
      : {}),
    ...(taken[index]?.isClosed ? { isClosed: true } : {}),
    ...(taken[index]?.line ? { line: taken[index]?.line } : {}),
  }));
  return [
    ...placed,
    ...tracesBeneath(
      analysis,
      shown.flatMap((each) => (each.dropped ? [each.belief] : [])),
      Math.max(0, ...placed.map((bar) => bar.row + 1)),
    ),
  ];
}

/**
 * The bars of every lane at an event, given the bars shown in each, placed as `placedInLane` places them,
 * with each reading of one chord in the numerals lane in line with its chord where it can be.
 */
export function placedLanes(
  analysis: Analysis,
  eventIndex: number,
  inLane: (layer: Layer) => readonly Shown[],
): ReadonlyMap<Layer, readonly Placed[]> {
  const chords = placedInLane(analysis, eventIndex, inLane("Harmony"));
  const chordRows = new Map(
    chords
      .filter((bar) => bar.tailOf === undefined)
      .map((bar) => [bar.belief.hypothesis.id, bar.row]),
  );
  const chordRowOf = (belief: Belief) => {
    const [chord, ...others] = groundIdsAt(
      analysis,
      eventIndex,
      belief.hypothesis.id,
    ).filter((id) => hypothesisOf(analysis, id)?.layer === "Harmony");
    return chord === undefined || others.length > 0
      ? undefined
      : chordRows.get(chord);
  };
  return new Map(
    layers.map((layer) => [
      layer,
      layer === "Harmony"
        ? chords
        : placedInLane(
            analysis,
            eventIndex,
            inLane(layer),
            layer === "Function" ? chordRowOf : undefined,
          ),
    ]),
  );
}

/**
 * The bars in the order given, with each bracket drawn beneath the last of the bars it takes in that is shown.
 * In the chords lane, where the order cannot tell that bar from others the bracket takes in, as with chords heard one after another, equally likely and fitting as well,
 * the bracket is drawn beneath the one of them that begins first, so that it keeps its row while the analysis revises them.
 */
function withBracketsBeneath(
  bars: readonly Shown[],
  isChordsLane: boolean,
): readonly Shown[] {
  const order = new Map(
    bars.map((each, index) => [each.belief.hypothesis.id, index]),
  );
  const byId = new Map(bars.map((each) => [each.belief.hypothesis.id, each]));
  const orderOf = (bar: Shown) => order.get(bar.belief.hypothesis.id) ?? 0;
  return bars.map((bar) => {
    const takenIn = sortBy(
      orderOf,
      (bar.takesIn ?? []).flatMap((id) => byId.get(id) ?? []),
    );
    const last = takenIn.at(-1);
    if (last === undefined) return bar;
    const [anchor = last] = isChordsLane
      ? sortBy(
          (each) => [each.belief.span.start, -orderOf(each)],
          takenIn.filter(
            (each) => compareByLikelihood(each.belief, last.belief) === 0,
          ),
        )
      : [];
    return { ...bar, beneath: anchor.belief.hypothesis.id };
  });
}

/** The bars with each bracket's span reaching from the start of the first bar it takes in to the end of the last. */
function withBracketSpans<Taken extends Shown & { span: DefiniteSpan }>(
  bars: readonly Taken[],
): readonly Taken[] {
  const spanOf = new Map(
    bars.map((each) => [each.belief.hypothesis.id, each.span]),
  );
  return bars.map((bar) => {
    const spans = (bar.takesIn ?? []).flatMap((id) => spanOf.get(id) ?? []);
    return spans.length === 0
      ? bar
      : {
          ...bar,
          span: {
            start: Math.min(...spans.map((span) => span.start)),
            end: Math.max(...spans.map((span) => span.end)),
          },
        };
  });
}

/**
 * The bars of the chords lane in the order they are placed: from the likeliest down, a chord heard in the notes as struck before a chord offered behind another as likely,
 * the chord the way of hearing followed takes before another as likely, and of bars still alike, the one that begins first.
 * Each bar drawn beneath another follows that one: first a tail joined to it, then the rest in the order `copyOrderFinder` gives,
 * so that a folded row hides the least usual chords offered behind first.
 * Each keeps its row as other chords offered behind the same chord come and go, however their likelihoods change.
 */
function inSteadyOrder(
  analysis: Analysis,
  eventIndex: number,
  bars: readonly Shown[],
): readonly Shown[] {
  const ids = new Set(bars.map((each) => each.belief.hypothesis.id));
  const isMoved = (bar: Shown) =>
    bar.beneath !== undefined && ids.has(bar.beneath);
  const copyOrderOf = copyOrderFinder(analysis, eventIndex, bars);
  const placed: Shown[] = [];
  const place = (bar: Shown) => {
    placed.push(bar);
    sortBy(
      (other) => [
        other.isTail === true ? 0 : 1,
        copyOrderOf(other),
        other.belief.hypothesis.id,
      ],
      bars.filter(
        (other) => isMoved(other) && other.beneath === bar.belief.hypothesis.id,
      ),
    ).forEach(place);
  };
  const keyOf = (bar: Shown) => likelihoodKeyOf(bar, copyOrderOf(bar));
  bars
    .filter((bar) => !isMoved(bar))
    .sort(
      (one, other) =>
        compareShortfalls(one.belief, other.belief) ||
        compare(keyOf(one), keyOf(other)),
    )
    .forEach(place);
  return placed;
}

/**
 * What orders bars of the chords lane that `compareShortfalls` finds alike, as `compareByLikelihood` does, but by where they begin rather than by how well they fit,
 * and with a chord offered behind after a chord as likely heard in the notes as struck.
 */
function likelihoodKeyOf(bar: Shown, copyOrder: Comparable): Comparable {
  const { belief, isTaken } = bar;
  return [
    -belief.likelihood,
    isCopy(bar) ? 1 : 0,
    belief.shortfall === undefined ? 1 : 0,
    isTaken === false ? 1 : 0,
    isCopy(bar) ? copyOrder : 0,
    belief.span.start,
    belief.hypothesis.id,
  ];
}

/** Compares how far two readings fall behind the best path of their layer, where the analysis ranks both. */
function compareShortfalls(one: Belief, other: Belief): number {
  return one.shortfall === undefined || other.shortfall === undefined
    ? 0
    : one.shortfall - other.shortfall;
}

/** The bars in the order given, with each bar drawn beneath another moved to follow that one, after any moved there before it. */
function withEachBeneathItsBar(bars: readonly Shown[]): readonly Shown[] {
  const ids = new Set(bars.map((each) => each.belief.hypothesis.id));
  const isMoved = (bar: Shown) =>
    bar.beneath !== undefined && ids.has(bar.beneath);
  const placed: Shown[] = [];
  const place = (bar: Shown) => {
    placed.push(bar);
    for (const other of bars)
      if (isMoved(other) && other.beneath === bar.belief.hypothesis.id)
        place(other);
  };
  for (const bar of bars) if (!isMoved(bar)) place(bar);
  return placed;
}

/**
 * The bars with each lead-in to a Roman numeral moved to the end, so that it takes the first row free beneath its numeral
 * and never moves another numeral down a row as it comes and goes.
 */
function withNumeralTailsLast(bars: readonly Shown[]): readonly Shown[] {
  const isNumeralTail = (bar: Shown) =>
    bar.isTail === true && bar.belief.hypothesis.layer === "Function";
  return [
    ...bars.filter((bar) => !isNumeralTail(bar)),
    ...bars.filter(isNumeralTail),
  ];
}

/**
 * The bars of the numerals lane in the order given, with every reading that has a chord's row to lie in placed before those that have none,
 * so that a reading beside a numeral, such as a cadential six-four, never takes the row of a numeral's chord and pushes that numeral out of line.
 * A reading likelier than a numeral it reads keeps its place among them, so that it still lies above that numeral.
 */
function withChordRowsFirst<Taken extends Shown>(
  analysis: Analysis,
  eventIndex: number,
  bars: readonly Taken[],
  chordRowOf: (belief: Belief) => number | undefined,
): readonly Taken[] {
  const inLine = bars.filter(
    (bar) => !bar.isTail && chordRowOf(bar.belief) !== undefined,
  );
  const byId = new Map(inLine.map((bar) => [bar.belief.hypothesis.id, bar]));
  const isLikelierThanItsNumeral = (bar: Taken) =>
    groundIdsAt(analysis, eventIndex, bar.belief.hypothesis.id).some((id) => {
      const numeral = byId.get(id);
      return (
        numeral !== undefined &&
        compareByLikelihood(bar.belief, numeral.belief) < 0
      );
    });
  const isFirst = (bar: Taken) =>
    byId.has(bar.belief.hypothesis.id) || isLikelierThanItsNumeral(bar);
  return [...bars.filter(isFirst), ...bars.filter((bar) => !isFirst(bar))];
}

/** The traces of dropped keys, in rows of their own beneath the given one, so that none lies above a key still held. */
function tracesBeneath(
  analysis: Analysis,
  traces: readonly Belief[],
  firstRow: number,
): readonly Placed[] {
  const spans = traces.map(({ span }) => ({
    start: span.start,
    end: span.end ?? span.start,
  }));
  const rows = rowsOf(onsetsOf(analysis), spans);
  return traces.map((belief, index) => ({
    belief,
    ...(spans[index] ?? NO_SPAN),
    row: firstRow + (rows[index] ?? 0),
  }));
}

type DefiniteSpan = Readonly<{ start: number; end: number }>;

/**
 * Finds the stretch a bar covers, heard by the given time: for a reading of the bass on the best path of the bass, the stretch over which the Voices row draws it
 * (see `bassesDrawnAt`), so that the row draws the bass the analysis hears at each place, the one the Roman numerals take their inversion from.
 * A reading on the path that the row draws nowhere, since each note it holds there lies above the real bass of its chord, has no bar.
 * A rival reading off the path, and every other bar, covers its whole span.
 */
function takenSpanFinder(
  analysis: Analysis,
  eventIndex: number,
  until: number,
): (belief: Belief, span: DefiniteSpan) => DefiniteSpan | undefined {
  const onPath = new Set(
    (rankingsAt(analysis, eventIndex)?.Voice?.best ?? []).map(
      (each) => each.id,
    ),
  );
  const drawn = bassesDrawnAt(analysis, eventIndex);
  const onsetOf = (event: number) =>
    analysis.events[event]?.onset ?? analysis.length;
  return (belief, span) => {
    const { id } = belief.hypothesis;
    if (!isBassReading(belief.hypothesis) || !onPath.has(id)) return span;
    const taken = drawn.filter((each) => each.id === id);
    const [first] = taken;
    const last = taken.at(-1);
    if (first === undefined || last === undefined) return undefined;
    const start = Math.max(span.start, onsetOf(first.from));
    const end = Math.min(until, onsetOf(last.to));
    return start < end ? { start, end } : span;
  };
}

const NO_SPAN: DefiniteSpan = { start: 0, end: 0 };

/** How much of the passage before a cadence its row keeps free for the cadence's name, in measures. */
const MEASURES_FOR_A_CADENCE_NAME = 2;

/**
 * The stretch of its row that a bar keeps to itself. A cadence falls on one beat, too narrow for its name,
 * so its bar lies back over the music before it, and no other cadence shares that part of the row.
 */
function withRoomForName(
  analysis: Analysis,
  belief: Belief,
  span: DefiniteSpan,
): DefiniteSpan {
  if (belief.hypothesis.layer !== "Cadence") return span;
  const room = MEASURES_FOR_A_CADENCE_NAME * analysis.measureLength;
  return { start: span.start - room, end: span.end };
}

/**
 * How many rows each lane needs at the event while the given hypothesis is chosen, or none is, for the bars over the stretch where one is given.
 * The Roman numerals and chords lanes are counted for the interpretation they follow, since they show only what goes with it.
 */
export function rowsNeededAt(
  analysis: Analysis,
  eventIndex: number,
  chosenId: string | undefined,
  stretch?: Stretch,
): ReadonlyMap<Layer, number> {
  return new Map(
    [...rowsAndLinesNeededAt(analysis, eventIndex, chosenId, stretch)].map(
      ([layer, { rows }]) => [layer, rows],
    ),
  );
}

/** How many rows each lane needs at the event, as `rowsNeededAt` counts them, and how many of the lines a folded lane keeps it has (see `linesOf`). */
export function rowsAndLinesNeededAt(
  analysis: Analysis,
  eventIndex: number,
  chosenId: string | undefined,
  stretch?: Stretch,
): ReadonlyMap<Layer, Readonly<{ rows: number; lines: number }>> {
  const { shown } = barsWithGroupsAt(
    analysis,
    eventIndex,
    interpretationFollowed(analysis, eventIndex, chosenId)?.memberIds,
    undefined,
    stretch,
  );
  const lanes = placedLanes(analysis, eventIndex, (layer) => {
    const inLane = shown.filter(
      ({ belief }) => laneOf(belief.hypothesis) === layer,
    );
    return layer === "Key"
      ? withDroppedKeys(analysis, eventIndex, inLane, stretch)
      : inLane;
  });
  return new Map(
    layers.map((layer) => {
      const placed = lanes.get(layer) ?? [];
      return [
        layer,
        {
          rows: Math.max(1, ...placed.map((bar) => bar.row + 1)),
          lines: linesOf(placed),
        },
      ];
    }),
  );
}

/**
 * Finds where a key or a group of phrases comes by the rank it is shown with: the most likely first, so that the way of hearing followed lies on top
 * where units equally likely by their own numbers compete. Readings of other lanes all come alike.
 */
function keyOrderFinder(
  analysis: Analysis,
  eventIndex: number,
): (belief: Belief) => number {
  const rankShownOf = rankShownFinder(analysis, eventIndex, undefined);
  return (belief) =>
    LANES_ORDERED_BY_RANK.includes(belief.hypothesis.layer)
      ? RANK_ORDER.indexOf(rankShownOf(belief))
      : 0;
}

const LANES_ORDERED_BY_RANK: readonly Layer[] = ["Key", "Group"];

/**
 * Finds the rank a reading is shown with, in the order of its row, its type, and the word that says how likely it is:
 * that of `keyRankFinder` for a key weighed by place, and that of `rankFinder` for any other reading.
 * Where the analysis does not work out likelihoods, in the lanes that show only what goes with the interpretation followed, given by its members,
 * a reading it does not take is close at best, so that a bar drawn beside the followed reading of a chord is never called the most likely.
 * Worked-out likelihoods already compare each reading with its rivals, so there every reading keeps its own rank.
 */
export function rankShownFinder(
  analysis: Analysis,
  eventIndex: number,
  memberIds: ReadonlySet<string> | undefined,
): (belief: Belief) => Rank {
  const rankOf = rankFinder(analysis, eventIndex);
  const keyRankOf = keyRankFinder(analysis, eventIndex);
  const isBeside = ({ hypothesis }: Belief) =>
    memberIds !== undefined &&
    likelihoodsAt(analysis, eventIndex) === undefined &&
    FILTERED_LAYERS.includes(hypothesis.layer) &&
    !memberIds.has(hypothesis.id);
  return (belief) => {
    const rank = keyRankOf(belief) ?? rankOf(belief);
    return rank === "MostLikely" && isBeside(belief) ? "Close" : rank;
  };
}

/**
 * Finds how a key weighed by place stands, for the order of the key row and for which key leads: a key still going on stands as it does
 * at the latest note heard, and a key that has ended as it does where it stands best, since that is where it was heard.
 * Gives nothing for a reading the analysis does not weigh by place.
 */
export function keyRankFinder(
  analysis: Analysis,
  eventIndex: number,
): (belief: Belief) => Rank | undefined {
  const rankOf = rankFinder(analysis, eventIndex);
  return (belief) => {
    const ranks = keyRanksByPlace(analysis, eventIndex, belief.hypothesis.id);
    if (ranks === undefined) return undefined;
    if (belief.span.end === undefined) return rankOf(belief);
    return RANK_ORDER.find((rank) => ranks.some((each) => each.rank === rank));
  };
}

const RANK_ORDER: readonly Rank[] = [
  "MostLikely",
  "Close",
  "Behind",
  "FarBehind",
  "SetAside",
];

/**
 * Finds where a reading of the numerals lane comes: a reading of one chord, which is a numeral or a reading of a numeral's chord
 * such as a cadential six-four, before a reading that groups several numerals or chords, such as a progression or a sequence. Readings of other lanes all come alike.
 */
function groupOrderFinder(
  analysis: Analysis,
  eventIndex: number,
): (belief: Belief) => number {
  const isOverChord = (id: string) =>
    groundIdsAt(analysis, eventIndex, id).filter(
      (ground) => hypothesisOf(analysis, ground)?.layer === "Harmony",
    ).length === 1;
  return ({ hypothesis }) =>
    hypothesis.layer !== "Function" ||
    isOverChord(hypothesis.id) ||
    READINGS_BESIDE_A_NUMERAL.includes(hypothesis.pattern?.id ?? "")
      ? 0
      : 1;
}
