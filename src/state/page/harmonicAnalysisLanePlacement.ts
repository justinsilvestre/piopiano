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
import {
  type Interpretation,
  interpretationsAt,
} from "#state/harmonicAnalysis/interpretation.ts";
import { rowsOf } from "#state/page/harmonicAnalysisRows.ts";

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

/** The key a hypothesis is heard in, such as the key of a Roman numeral, if it depends on one. */
function keyIdOf(
  analysis: Analysis,
  hypothesis: Hypothesis,
): string | undefined {
  return hypothesis.dependsOn?.find(
    (id) => hypothesisOf(analysis, id)?.layer === "Key",
  );
}

/** The bars of one lane at an event, from the best supported down, each in the highest row where it overlaps none above it. */
export function placedInLane(
  analysis: Analysis,
  eventIndex: number,
  beliefs: readonly Belief[],
): readonly Placed[] {
  const until = heardUntil(analysis, eventIndex);
  const ranked = [...beliefs].sort((a, b) => b.support - a.support);
  const spans = ranked.map((belief) => spanUntil(belief.span, until));
  const rows = rowsOf(onsetsOf(analysis), spans);
  return ranked.map((belief, index) => ({
    belief,
    ...(spans[index] ?? { start: 0, end: 0 }),
    row: rows[index] ?? 0,
  }));
}

/**
 * How many rows each lane keeps: as many as it needs at its fullest event. The Roman numerals lane is counted once for the keys of
 * each interpretation offered at an event, since it shows the numerals of one interpretation's keys at a time.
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

/** The groups of hypotheses a lane may show together at an event: each lane's, with the Roman numerals once for each interpretation's keys. */
function groupsAt(
  analysis: Analysis,
  eventIndex: number,
): readonly (readonly Belief[])[] {
  const shown = shownAt(analysis, eventIndex);
  const others = layers
    .filter((layer) => layer !== "Function")
    .map((layer) =>
      shown.filter((belief) => belief.hypothesis.layer === layer),
    );
  const numerals = shown.filter(
    (belief) => belief.hypothesis.layer === "Function",
  );
  const keySets = interpretationsAt(analysis, eventIndex).map(
    (interpretation) => keyIdsOf(analysis, interpretation),
  );
  const numeralGroups = (keySets.length === 0 ? [undefined] : keySets).map(
    (keyIds) => numerals.filter(keyFilter(analysis, keyIds, undefined)),
  );
  return [...others, ...numeralGroups];
}

/** The keys an interpretation takes. */
export function keyIdsOf(
  analysis: Analysis,
  interpretation: Interpretation,
): ReadonlySet<string> {
  return new Set(
    [...interpretation.memberIds].filter(
      (id) => hypothesisOf(analysis, id)?.layer === "Key",
    ),
  );
}

/**
 * Whether a hypothesis is shown given the keys heard: any that is not a Roman numeral, the chosen one, and the numerals in those keys.
 * With no keys given, every hypothesis is shown.
 */
export function keyFilter(
  analysis: Analysis,
  keyIds: ReadonlySet<string> | undefined,
  chosenId: string | undefined,
): (belief: Belief) => boolean {
  return ({ hypothesis }) => {
    if (keyIds === undefined || hypothesis.layer !== "Function") return true;
    const keyId = keyIdOf(analysis, hypothesis);
    return (
      hypothesis.id === chosenId || keyId === undefined || keyIds.has(keyId)
    );
  };
}

const onsetsByAnalysis = new WeakMap<Analysis, readonly number[]>();

function onsetsOf(analysis: Analysis): readonly number[] {
  const known = onsetsByAnalysis.get(analysis);
  if (known) return known;
  const onsets = analysis.events.map((event) => event.onset);
  onsetsByAnalysis.set(analysis, onsets);
  return onsets;
}
