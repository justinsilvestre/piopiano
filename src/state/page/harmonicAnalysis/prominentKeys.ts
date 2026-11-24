/**
 * Which keys the analysis has held among its two likeliest for at least a beat: on the best path of keys, or first among the keys off it that are still offered.
 * A key that was never more than one of several far-fetched ones, or held second for a single note, leaves no trace when it is dropped.
 */
import {
  type Analysis,
  type Hypothesis,
  hypothesisOf,
  type Ranking,
  rankingsAt,
} from "#state/harmonicAnalysis/analysis.ts";
import { standingIn } from "#state/harmonicAnalysis/belief.ts";
import { majorKey, minorKey } from "#state/harmonicAnalysis/patterns/key.ts";

/** Finds whether a key had been among the two likeliest for at least a beat by the given event. */
export function prominentKeyFinder(
  analysis: Analysis,
  eventIndex: number,
): (id: string) => boolean {
  const known = workedOutUpTo(analysis, eventIndex);
  return (id) =>
    (known.prominentFrom.get(id) ?? Number.POSITIVE_INFINITY) <= eventIndex;
}

/** Whether a hypothesis is that the music is in a key, as opposed to a change of key or a tonicization. */
export function isKeyHypothesis(hypothesis: Hypothesis | undefined): boolean {
  const pattern = hypothesis?.pattern?.id;
  return pattern === majorKey.id || pattern === minorKey.id;
}

/**
 * What has been worked out for an analysis through the event `upTo`: how long each key has been among the two likeliest,
 * in whole notes, and the event by which that came to a beat.
 */
type Worked = {
  upTo: number;
  heldFor: Map<string, number>;
  prominentFrom: Map<string, number>;
};

/**
 * Kept by the record an analysis is read from, where it has one, since the page is given a new analysis for each stretch worked out
 * while the record only grows; otherwise by the analysis itself.
 */
const worked = new WeakMap<object, Worked>();

function workedOutUpTo(analysis: Analysis, eventIndex: number): Worked {
  const owner = analysis.record ?? analysis;
  const known = worked.get(owner) ?? {
    upTo: -1,
    heldFor: new Map(),
    prominentFrom: new Map(),
  };
  for (let event = known.upTo + 1; event <= eventIndex; event++) {
    const ranking = rankingsAt(analysis, event)?.Key;
    const next = analysis.events[event + 1];
    // A note is counted once the note after it is heard, which gives its length, and once the record ranks keys after it.
    if (analysis.record !== undefined && (ranking === undefined || !next))
      break;
    const length =
      (next?.onset ?? analysis.length) - (analysis.events[event]?.onset ?? 0);
    for (const id of ranking ? prominentIn(analysis, ranking, event) : []) {
      const heldFor = (known.heldFor.get(id) ?? 0) + length;
      known.heldFor.set(id, heldFor);
      if (heldFor >= analysis.beatLength && !known.prominentFrom.has(id))
        known.prominentFrom.set(id, event);
    }
    known.upTo = event;
  }
  worked.set(owner, known);
  return known;
}

function prominentIn(
  analysis: Analysis,
  ranking: Ranking,
  eventIndex: number,
): readonly string[] {
  const runnerUp = ranking.alternatives.find(
    ({ id }) =>
      isKeyHypothesis(hypothesisOf(analysis, id)) &&
      standingIn(analysis, id, eventIndex) === "Live",
  );
  return [
    ...new Set([
      ...ranking.best.map((segment) => segment.id),
      ...(runnerUp ? [runnerUp.id] : []),
    ]),
  ];
}
