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
 * Within a voice, and in the other lanes, the readings that stand on their own come before those that rest on a reading of the same lane,
 * so that a phrase lies above its parts and a numeral above the progression it belongs to. Each kind comes from the likeliest down.
 */
export function placedInLane(
  analysis: Analysis,
  eventIndex: number,
  shown: readonly Shown[],
): readonly Placed[] {
  const until = heardUntil(analysis, eventIndex);
  const orderOf = (each: Shown) =>
    voiceOrderOf(each.belief) * 2 + (each.isDerived ? 1 : 0);
  const ranked = [...shown]
    .sort(
      (a, b) =>
        orderOf(a) - orderOf(b) || compareByLikelihood(a.belief, b.belief),
    )
    .map((each) => each.belief);
  const spans = ranked.map((belief) => spanUntil(belief.span, until));
  const rows = rowsOf(onsetsOf(analysis), spans);
  return ranked.map((belief, index) => ({
    belief,
    ...(spans[index] ?? { start: 0, end: 0 }),
    row: rows[index] ?? 0,
  }));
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
