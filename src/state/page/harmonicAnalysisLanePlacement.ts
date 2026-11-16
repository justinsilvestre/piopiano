/**
 * The row of each bar under the score at an event, and how many rows each lane keeps so that its height
 * stays the same at every event under the readings highlighted. Which hypotheses have bars is in `harmonicAnalysisBarsShown.ts`.
 */
import {
  type Analysis,
  type Layer,
  layers,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  type Belief,
  compareByLikelihood,
  heardUntil,
  spanUntil,
} from "#state/harmonicAnalysis/belief.ts";
import {
  barsShownAt,
  type Shown,
} from "#state/page/harmonicAnalysisBarsShown.ts";
import {
  type HeardAs,
  interpretationFollowed,
} from "#state/page/harmonicAnalysisInterpretations.ts";
import { rowsOf } from "#state/page/harmonicAnalysisRows.ts";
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
 * The bars of one lane at an event, each in the highest row where it overlaps none above it. Voices come in their order on the score, the melody first.
 * Within a voice, and in the other lanes, the readings of the way of hearing followed come before their rivals. Of each, the readings that stand
 * on their own come before those that rest on a reading of the same lane, so that a phrase lies above its parts, and a key above the change of key
 * that explains it. Each kind comes from the likeliest down.
 */
export function placedInLane(
  analysis: Analysis,
  eventIndex: number,
  shown: readonly Shown[],
): readonly Placed[] {
  const until = heardUntil(analysis, eventIndex);
  const orderOf = (each: Shown) =>
    voiceOrderOf(each.belief) * 4 +
    (each.isTaken ? 0 : 2) +
    (each.isDerived ? 1 : 0);
  const ranked = [...shown]
    .sort(
      (a, b) =>
        orderOf(a) - orderOf(b) || compareByLikelihood(a.belief, b.belief),
    )
    .map((each) => each.belief);
  const spans = ranked.map((belief) => spanUntil(belief.span, until));
  const rows = ranked.some((belief) => voiceOf(belief.hypothesis))
    ? voiceRowsOf(analysis, ranked, spans)
    : rowsOf(
        onsetsOf(analysis),
        ranked.map((belief, index) =>
          withRoomForName(analysis, belief, spans[index] ?? NO_SPAN),
        ),
      );
  return ranked.map((belief, index) => ({
    belief,
    ...(spans[index] ?? NO_SPAN),
    row: rows[index] ?? 0,
  }));
}

type DefiniteSpan = Readonly<{ start: number; end: number }>;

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
  const hasInnerVoice = analysis.hypotheses.some(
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
 * How many rows each lane keeps under the readings highlighted: as many as it needs at its fullest event.
 * The Roman numerals and chords lanes are counted for the interpretation they follow at each event, since they show only what goes with it.
 */
export function rowCountsOf(
  analysis: Analysis,
  heardAs: HeardAs,
): ReadonlyMap<Layer, number> {
  const known = rowCountsByAnalysis.get(analysis) ?? new Map();
  rowCountsByAnalysis.set(analysis, known);
  const key = JSON.stringify(heardAs);
  const counted = known.get(key) ?? rowCountsWorkedOut(analysis, heardAs);
  known.set(key, counted);
  return counted;
}

const rowCountsByAnalysis = new WeakMap<
  Analysis,
  Map<string, ReadonlyMap<Layer, number>>
>();

function rowCountsWorkedOut(
  analysis: Analysis,
  heardAs: HeardAs,
): ReadonlyMap<Layer, number> {
  const rowCounts = new Map<Layer, number>(layers.map((layer) => [layer, 1]));
  analysis.events.forEach((_, eventIndex) => {
    const shown = barsShownAt(
      analysis,
      eventIndex,
      interpretationFollowed(analysis, eventIndex, heardAs)?.memberIds,
      undefined,
    );
    for (const layer of layers) {
      const placed = placedInLane(
        analysis,
        eventIndex,
        shown.filter(({ belief }) => belief.hypothesis.layer === layer),
      );
      const needed = Math.max(1, ...placed.map((bar) => bar.row + 1));
      rowCounts.set(layer, Math.max(rowCounts.get(layer) ?? 1, needed));
    }
  });
  return rowCounts;
}

/** Where a reading of a voice comes among the voices, from the top of the score down; other readings come first. */
function voiceOrderOf({ hypothesis }: Belief): number {
  const voice = voiceOf(hypothesis);
  return voice === undefined ? 0 : VOICE_ORDER.indexOf(voice);
}

const VOICE_ORDER: readonly Voice[] = ["Melody", "Inner", "Bass"];

const onsetsByAnalysis = new WeakMap<Analysis, readonly number[]>();

function onsetsOf(analysis: Analysis): readonly number[] {
  const known = onsetsByAnalysis.get(analysis);
  if (known) return known;
  const onsets = analysis.events.map((event) => event.onset);
  onsetsByAnalysis.set(analysis, onsets);
  return onsets;
}
