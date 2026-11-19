/**
 * The row of each bar under the score at an event, and how many rows each lane keeps so that its height
 * stays the same at every event while the same hypothesis is chosen. Which hypotheses have bars is in `harmonicAnalysisBarsShown.ts`.
 */
import {
  type Analysis,
  groundIdsAt,
  hypothesesOf,
  hypothesisOf,
  type Layer,
  layers,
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
  READINGS_BESIDE_A_NUMERAL,
  type Shown,
} from "#state/page/harmonicAnalysisBarsShown.ts";
import { bassesDrawnAt } from "#state/page/harmonicAnalysisBassDrawn.ts";
import { barsWithGroupsAt } from "#state/page/harmonicAnalysisChordGroupsShown.ts";
import { withDroppedKeys } from "#state/page/harmonicAnalysisDroppedKeys.ts";
import { interpretationFollowed } from "#state/page/harmonicAnalysisInterpretations.ts";
import { onsetsOf } from "#state/page/harmonicAnalysisOnsets.ts";
import { rowsOf, stackedRowsOf } from "#state/page/harmonicAnalysisRows.ts";
import type { Stretch } from "#state/page/harmonicAnalysisStretch.ts";
import { type Voice, voiceOf } from "#state/page/harmonicAnalysisVoices.ts";

export type Placed = Readonly<{
  belief: Belief;
  /** The stretch of the passage the bar covers, in whole notes, ending no later than what has been heard. */
  start: number;
  end: number;
  /** Rows are counted from the top. */
  row: number;
}>;

/**
 * The bars of one lane at an event, each in the highest row where it overlaps none above it, or in the key row beneath every likelier bar it overlaps. Voices come in their order on the score, the melody first.
 * Within a voice, and in the other lanes, readings come from the likeliest down, keys as `keyRankFinder` ranks them,
 * so that the key preferred at the latest note lies on top even where another began earlier. In the numerals lane, readings of one chord come before readings
 * of several (see `groupOrderFinder`), so that a second reading of a chord lies next to its numeral. Of readings equally likely, those that stand on their own
 * come before those that rest on a reading of the same lane, so that a phrase lies above its parts, and a key above the change of key that explains it.
 * Traces of dropped keys lie in rows of their own beneath the rest.
 */
export function placedInLane(
  analysis: Analysis,
  eventIndex: number,
  shown: readonly Shown[],
): readonly Placed[] {
  const until = heardUntil(analysis, eventIndex);
  const keyOrderOf = keyOrderFinder(analysis, eventIndex);
  const groupOrderOf = groupOrderFinder(analysis, eventIndex);
  const takenSpanOf = takenSpanFinder(analysis, eventIndex, until);
  const taken = shown
    .filter((each) => each.dropped === undefined)
    .sort(
      (a, b) =>
        voiceOrderOf(a.belief) - voiceOrderOf(b.belief) ||
        keyOrderOf(a.belief) - keyOrderOf(b.belief) ||
        groupOrderOf(a.belief) - groupOrderOf(b.belief) ||
        compareByLikelihood(a.belief, b.belief) ||
        Number(a.isDerived) - Number(b.isDerived),
    )
    .flatMap(({ belief }) => {
      const span = takenSpanOf(belief, spanUntil(belief.span, until));
      return span === undefined ? [] : [{ belief, span }];
    });
  const ranked = taken.map((each) => each.belief);
  const spans = taken.map((each) => each.span);
  const rows = ranked.some((belief) => voiceOf(belief.hypothesis))
    ? voiceRowsOf(analysis, ranked, spans)
    : ranked.some((belief) => belief.hypothesis.layer === "Key")
      ? stackedRowsOf(spans)
      : rowsOf(
          onsetsOf(analysis),
          ranked.map((belief, index) =>
            withRoomForName(analysis, belief, spans[index] ?? NO_SPAN),
          ),
        );
  const placed = ranked.map((belief, index) => ({
    belief,
    ...(spans[index] ?? NO_SPAN),
    row: rows[index] ?? 0,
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
 * A reading on the path that the row draws nowhere, since each note it holds there lies in a voice above the bass, has no bar.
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
    if (voiceOf(belief.hypothesis) !== "Bass" || !onPath.has(id)) return span;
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
 * The rows of the voices lane's bars, given from the melody down. Each voice has a row of its own that it keeps from note to note:
 * the melody the first, an inner voice the second, and the bass the next, which is the second in a passage with no inner voice.
 * Rival readings of a voice lie beneath it and push the voices below them down.
 */
function voiceRowsOf(
  analysis: Analysis,
  beliefs: readonly Belief[],
  spans: readonly DefiniteSpan[],
): readonly number[] {
  const hasInnerVoice = hypothesesOf(analysis).some(
    (hypothesis) => voiceOf(hypothesis) === "Inner",
  );
  const homeRows = [0, 1, hasInnerVoice ? 2 : 1];
  const rows: number[] = [];
  let firstFree = 0;
  homeRows.forEach((homeRow, order) => {
    const indexes = beliefs.flatMap((belief, index) =>
      voiceOrderOf(belief) === order ? [index] : [],
    );
    const within = rowsOf(
      onsetsOf(analysis),
      indexes.map((index) => spans[index] ?? NO_SPAN),
    );
    const top = Math.max(homeRow, firstFree);
    indexes.forEach((index, place) => {
      rows[index] = top + (within[place] ?? 0);
    });
    firstFree = Math.max(
      firstFree,
      ...indexes.map((index) => (rows[index] ?? 0) + 1),
    );
  });
  return rows;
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
  const { shown } = barsWithGroupsAt(
    analysis,
    eventIndex,
    interpretationFollowed(analysis, eventIndex, chosenId)?.memberIds,
    undefined,
    stretch,
  );
  return new Map(
    layers.map((layer) => {
      const inLane = shown.filter(
        ({ belief }) => belief.hypothesis.layer === layer,
      );
      const placed = placedInLane(
        analysis,
        eventIndex,
        layer === "Key"
          ? withDroppedKeys(analysis, eventIndex, inLane, stretch)
          : inLane,
      );
      return [layer, Math.max(1, ...placed.map((bar) => bar.row + 1))];
    }),
  );
}

/** Finds where a key comes by the rank it is shown with: the most likely first. Readings of other lanes all come alike. */
function keyOrderFinder(
  analysis: Analysis,
  eventIndex: number,
): (belief: Belief) => number {
  const rankShownOf = rankShownFinder(analysis, eventIndex, undefined);
  return (belief) =>
    belief.hypothesis.layer === "Key"
      ? RANK_ORDER.indexOf(rankShownOf(belief))
      : 0;
}

/**
 * Finds the rank a reading is shown with, in the order of its row, its type, and the word that says how likely it is:
 * that of `keyRankFinder` for a key weighed by place, and that of `rankFinder` for any other reading.
 * In the lanes that show only what goes with the interpretation followed, given by its members, a reading it does not take is close at best,
 * so that a bar drawn beside the followed reading of a chord is never called the most likely.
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
 * such as a cadential six-four, before a reading that groups several numerals, such as a progression. Readings of other lanes all come alike.
 */
function groupOrderFinder(
  analysis: Analysis,
  eventIndex: number,
): (belief: Belief) => number {
  const isOverChord = (id: string) =>
    groundIdsAt(analysis, eventIndex, id).some(
      (ground) => hypothesisOf(analysis, ground)?.layer === "Harmony",
    );
  return ({ hypothesis }) =>
    hypothesis.layer !== "Function" ||
    isOverChord(hypothesis.id) ||
    READINGS_BESIDE_A_NUMERAL.includes(hypothesis.pattern?.id ?? "")
      ? 0
      : 1;
}

/** Where a reading of a voice comes among the voices, from the top of the score down; other readings come first. */
function voiceOrderOf({ hypothesis }: Belief): number {
  const voice = voiceOf(hypothesis);
  return voice === undefined ? 0 : VOICE_ORDER.indexOf(voice);
}

const VOICE_ORDER: readonly Voice[] = ["Melody", "Inner", "Bass"];
