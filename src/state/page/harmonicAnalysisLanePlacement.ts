/**
 * Which hypotheses have bars under the score at an event, the row of each, and how many rows each lane keeps so that its height
 * stays the same at every event under the readings highlighted.
 */
import {
  type Analysis,
  groundIdsAt,
  type Hypothesis,
  hypothesisOf,
  type Layer,
  layers,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  type Belief,
  beliefsAt,
  compareByLikelihood,
  heardUntil,
  spanUntil,
} from "#state/harmonicAnalysis/belief.ts";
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
 * The hypotheses that have bars at an event: those the notes have not ruled out, leaving out any that had already been set aside
 * at the event before, so that a hypothesis is struck through for one event before it goes.
 */
export function shownAt(
  analysis: Analysis,
  eventIndex: number,
): readonly Belief[] {
  const setAsideBefore = new Set(
    eventIndex === 0
      ? []
      : beliefsAt(analysis, eventIndex - 1)
          .filter((belief) => belief.standing !== "Live")
          .map((belief) => belief.hypothesis.id),
  );
  return beliefsAt(analysis, eventIndex).filter(
    (belief) =>
      belief.standing === "Live" ||
      (belief.standing === "SetAside" &&
        !setAsideBefore.has(belief.hypothesis.id)),
  );
}

/**
 * The bars of one lane at an event, each in the highest row where it overlaps none above it. Voices come in their order on the score, the melody first.
 * Within a voice, and in the other lanes, the bars come from the likeliest hypothesis down.
 */
export function placedInLane(
  analysis: Analysis,
  eventIndex: number,
  beliefs: readonly Belief[],
): readonly Placed[] {
  const until = heardUntil(analysis, eventIndex);
  const ranked = [...beliefs].sort(
    (a, b) => voiceOrderOf(a) - voiceOrderOf(b) || compareByLikelihood(a, b),
  );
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
    const isAlongside = alongsideFilter(
      analysis,
      eventIndex,
      interpretationFollowed(analysis, eventIndex, heardAs)?.memberIds,
      undefined,
    );
    const shown = shownAt(analysis, eventIndex).filter(isAlongside);
    for (const layer of layers) {
      const placed = placedInLane(
        analysis,
        eventIndex,
        shown.filter((belief) => belief.hypothesis.layer === layer),
      );
      const needed = Math.max(1, ...placed.map((bar) => bar.row + 1));
      rowCounts.set(layer, Math.max(rowCounts.get(layer) ?? 1, needed));
    }
  });
  return rowCounts;
}

/**
 * Whether a hypothesis is shown alongside the given interpretation: any outside the Roman numerals and chords lanes, the chosen one,
 * the numerals whose keys and chords the interpretation takes, directly or through the numerals they rest on,
 * and the chords over a reading of the bass that the interpretation takes. With no interpretation given, every hypothesis is shown.
 * What a hypothesis rests on is what it rests on after the given event.
 */
export function alongsideFilter(
  analysis: Analysis,
  eventIndex: number,
  memberIds: ReadonlySet<string> | undefined,
  chosenId: string | undefined,
): (belief: Belief) => boolean {
  if (memberIds === undefined) return () => true;
  const groundsOf = (hypothesis: Hypothesis) =>
    groundIdsAt(analysis, eventIndex, hypothesis.id).flatMap(
      (id) => hypothesisOf(analysis, id) ?? [],
    );
  const isGrounded = (hypothesis: Hypothesis): boolean =>
    groundsOf(hypothesis).every((ground) => {
      if (ground.layer === "Function") return isGrounded(ground);
      return (
        (ground.layer !== "Key" && ground.layer !== "Harmony") ||
        memberIds.has(ground.id)
      );
    });
  const isOverBassTaken = (hypothesis: Hypothesis) => {
    const basses = groundsOf(hypothesis).filter(
      (ground) => ground.layer === "Voice",
    );
    return basses.length === 0 || basses.some((bass) => memberIds.has(bass.id));
  };
  return ({ hypothesis }) =>
    hypothesis.id === chosenId ||
    (hypothesis.layer === "Function" && isGrounded(hypothesis)) ||
    (hypothesis.layer === "Harmony" && isOverBassTaken(hypothesis)) ||
    !FILTERED_LAYERS.includes(hypothesis.layer);
}

/** The lanes that show only what goes with the interpretation followed, since they would otherwise repeat each chord or numeral once for each reading under it. */
const FILTERED_LAYERS: readonly Layer[] = ["Function", "Harmony"];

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
