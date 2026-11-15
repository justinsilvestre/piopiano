/**
 * Which hypotheses have bars under the score at an event, the row of each, and how many rows each lane keeps so that its height
 * stays the same at every event.
 */
import {
  type Analysis,
  type Hypothesis,
  hypothesisOf,
  type Layer,
  layers,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  type Belief,
  beliefsAt,
  heardUntil,
  SET_ASIDE_BELOW,
  spanUntil,
} from "#state/harmonicAnalysis/belief.ts";
import { interpretationsAt } from "#state/harmonicAnalysis/interpretation.ts";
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
 * The hypotheses that have bars at an event: those the notes have not ruled out, leaving out any whose support had already fallen away
 * at the event before, so that a hypothesis is struck through for one event before it goes.
 */
export function shownAt(
  analysis: Analysis,
  eventIndex: number,
): readonly Belief[] {
  const fallenBefore = new Set(
    eventIndex === 0
      ? []
      : beliefsAt(analysis, eventIndex - 1)
          .filter((belief) => belief.support < SET_ASIDE_BELOW)
          .map((belief) => belief.hypothesis.id),
  );
  return beliefsAt(analysis, eventIndex).filter(
    (belief) =>
      !belief.isRuledOut &&
      !(
        belief.support < SET_ASIDE_BELOW &&
        fallenBefore.has(belief.hypothesis.id)
      ),
  );
}

/**
 * The bars of one lane at an event, each in the highest row where it overlaps none above it. Voices come in their order on the score, the melody first.
 * Where the analysis ranks the lane's hypotheses, those on the best path come first, then the others by how far they fall behind it;
 * the rest follow from the best supported down.
 */
export function placedInLane(
  analysis: Analysis,
  eventIndex: number,
  beliefs: readonly Belief[],
): readonly Placed[] {
  const until = heardUntil(analysis, eventIndex);
  const behind = shortfallsAt(analysis, eventIndex);
  const shortfallOf = (belief: Belief) =>
    behind.get(belief.hypothesis.id) ?? Number.POSITIVE_INFINITY;
  const ranked = [...beliefs].sort(
    (a, b) =>
      voiceOrderOf(a) - voiceOrderOf(b) ||
      shortfallOf(a) - shortfallOf(b) ||
      b.support - a.support,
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
 * How many rows each lane keeps: as many as it needs at its fullest event. The Roman numerals and chords lanes are counted once for each
 * interpretation offered at an event, since each shows what goes with one interpretation at a time.
 */
export function rowCountsOf(analysis: Analysis): ReadonlyMap<Layer, number> {
  const known = rowCountsByAnalysis.get(analysis);
  if (known !== undefined) return known;
  const rowCounts = new Map<Layer, number>(layers.map((layer) => [layer, 1]));
  analysis.events.forEach((_, eventIndex) => {
    for (const group of groupsAt(analysis, eventIndex)) {
      const layer = group[0]?.hypothesis.layer;
      if (layer === undefined) continue;
      const placed = placedInLane(analysis, eventIndex, group);
      const needed = Math.max(...placed.map((bar) => bar.row + 1));
      rowCounts.set(layer, Math.max(rowCounts.get(layer) ?? 1, needed));
    }
  });
  rowCountsByAnalysis.set(analysis, rowCounts);
  return rowCounts;
}

const rowCountsByAnalysis = new WeakMap<Analysis, ReadonlyMap<Layer, number>>();

/** The groups of hypotheses a lane may show together at an event: each lane's, with the Roman numerals and chords once for each interpretation. */
function groupsAt(
  analysis: Analysis,
  eventIndex: number,
): readonly (readonly Belief[])[] {
  const shown = shownAt(analysis, eventIndex);
  const ofLayer = (layer: Layer) =>
    shown.filter((belief) => belief.hypothesis.layer === layer);
  const others = layers
    .filter((layer) => !FILTERED_LAYERS.includes(layer))
    .map(ofLayer);
  const memberSets = interpretationsAt(analysis, eventIndex).map(
    (interpretation) => interpretation.memberIds,
  );
  const filtered = FILTERED_LAYERS.flatMap((layer) =>
    (memberSets.length === 0 ? [undefined] : memberSets).map((memberIds) =>
      ofLayer(layer).filter(alongsideFilter(analysis, memberIds, undefined)),
    ),
  );
  return [...others, ...filtered];
}

/**
 * Whether a hypothesis is shown alongside the given interpretation: any outside the Roman numerals and chords lanes, the chosen one,
 * the numerals whose keys and chords the interpretation takes, directly or through the numerals they rest on,
 * and the chords over a reading of the bass that the interpretation takes. With no interpretation given, every hypothesis is shown.
 */
export function alongsideFilter(
  analysis: Analysis,
  memberIds: ReadonlySet<string> | undefined,
  chosenId: string | undefined,
): (belief: Belief) => boolean {
  if (memberIds === undefined) return () => true;
  const groundsOf = (hypothesis: Hypothesis) =>
    (hypothesis.dependsOn ?? []).flatMap(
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

/** How far each ranked hypothesis falls behind the best path of its layer after the event: 0 on the path, its shortfall off it. */
export function shortfallsAt(
  analysis: Analysis,
  eventIndex: number,
): ReadonlyMap<string, number> {
  const rankings = Object.values(analysis.events[eventIndex]?.rankings ?? {});
  return new Map([
    ...rankings.flatMap(({ alternatives }) =>
      alternatives.map(({ id, shortfall }) => [id, shortfall] as const),
    ),
    ...rankings.flatMap(({ best }) => best.map(({ id }) => [id, 0] as const)),
  ]);
}

const onsetsByAnalysis = new WeakMap<Analysis, readonly number[]>();

function onsetsOf(analysis: Analysis): readonly number[] {
  const known = onsetsByAnalysis.get(analysis);
  if (known) return known;
  const onsets = analysis.events.map((event) => event.onset);
  onsetsByAnalysis.set(analysis, onsets);
  return onsets;
}
