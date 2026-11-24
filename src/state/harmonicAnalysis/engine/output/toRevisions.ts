/**
 * Turns the changes the engine records at an event into the revisions the screen lists, the event's main news first.
 * Each revision states the hypothesis's span, standing, and fit, with the evidence for the change.
 */
import { sortBy } from "#core/compare.ts";
import type {
  Layer,
  Revision,
  RevisionKind,
  Standing,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  type HypothesisChange,
  type HypothesisChangeKind,
  isHypothesisChange,
} from "#state/harmonicAnalysis/engine/changes.ts";
import { supportsAmong } from "#state/harmonicAnalysis/engine/dependence.ts";
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import type {
  Hypothesis,
  Status,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { evidenceOf } from "#state/harmonicAnalysis/engine/output/toEvidence.ts";

/** What the revisions are worked out from: the hypotheses after an event, what the event changed, and how likely each hypothesis is. */
export type Held = Pick<Snapshot, "hypotheses" | "changes" | "likelihoods">;

/**
 * The revisions of the event that `after` follows, among the hypotheses shown, given what was held before the event.
 * A change of fit too small to tell a user about is left out, and so are the answers to expectations,
 * which the screen lists apart, from the way of hearing it follows (see `toHearing.ts`).
 */
export function revisionsOf(
  after: Held,
  before: Held | undefined,
  shownIds: ReadonlySet<string>,
  onsetOf: (eventIndex: number) => number,
): readonly Revision[] {
  const told = after.changes.filter(isHypothesisChange).flatMap((change) => {
    const hypothesis = after.hypotheses.get(change.hypothesisId);
    const isTold =
      hypothesis !== undefined &&
      shownIds.has(hypothesis.id) &&
      !isSlight(change, hypothesis, before);
    return isTold ? [{ change, hypothesis }] : [];
  });
  const supportsChanged = supportsChangedIn(after);
  return sortBy(({ change, hypothesis }) => {
    const rise =
      (after.likelihoods.get(hypothesis.id) ?? 0) -
      (before?.likelihoods.get(hypothesis.id) ?? 0);
    return [newsRankOf(change.kind, rise), LAYER_ORDER[hypothesis.layer]];
  }, told).map(({ change, hypothesis }) => ({
    hypothesisId: hypothesis.id,
    kind: KINDS[change.kind],
    span: {
      start: onsetOf(hypothesis.start),
      end: hypothesis.end === undefined ? undefined : onsetOf(hypothesis.end),
    },
    standing: STANDINGS[hypothesis.status],
    fit: hypothesis.fit,
    evidence: evidenceOf(change, supportsChanged(hypothesis)),
  }));
}

const KINDS = {
  Opened: "Emergence",
  Recovered: "Recovery",
  Recontextualized: "Recontextualization",
  Strengthened: "Strengthening",
  Weakened: "Weakening",
  FitRaised: "FitGain",
  FitLowered: "FitLoss",
  Bounded: "Boundary",
  Resegmented: "Resegmentation",
  Closed: "Closure",
  Outranked: "Weakening",
} satisfies Record<HypothesisChangeKind, RevisionKind>;

const STANDINGS = {
  Open: "Live",
  Ended: "Live",
  Unlikely: "SetAside",
  Closed: "RuledOut",
} satisfies Record<Status, Standing>;

/** A fit that moves by less than this is the same fit to a user, as when one more note of a long key belongs to its scale. The size is a choice for showing, not from a source. */
const SLIGHT_FIT_CHANGE = 0.005;

/** A likelihood that moves by this much changes which hypotheses a listener goes by. The size is a choice for showing, not from a source. */
const LARGE_LIKELIHOOD_CHANGE = 0.5;

/** The layers in the order their news is told: a chord, a cadence, a key, a phrase, a group of phrases, and then the finer and the plainer layers. */
const LAYER_ORDER = {
  Harmony: 0,
  Cadence: 1,
  Key: 2,
  Phrase: 3,
  Group: 4,
  Function: 5,
  Melody: 6,
  Voice: 7,
} satisfies Record<Layer, number>;

function isSlight(
  change: HypothesisChange,
  hypothesis: Hypothesis,
  before: Held | undefined,
): boolean {
  const earlier = before?.hypotheses.get(hypothesis.id);
  return (
    (change.kind === "FitRaised" || change.kind === "FitLowered") &&
    earlier !== undefined &&
    Math.abs(hypothesis.fit - earlier.fit) < SLIGHT_FIT_CHANGE
  );
}

/**
 * Where a change comes in the telling: a hypothesis that is new, heard differently, or much likelier or less likely than it was;
 * then any other change of likelihood; then a change of fit; and last a span that only came to its end.
 */
function newsRankOf(kind: HypothesisChangeKind, rise: number): number {
  if (kind === "Bounded") return 3;
  if (kind === "FitRaised" || kind === "FitLowered") return 2;
  const isLikelihoodChange =
    kind === "Strengthened" || kind === "Weakened" || kind === "Outranked";
  return isLikelihoodChange && Math.abs(rise) < LARGE_LIKELIHOOD_CHANGE ? 1 : 0;
}

/** Finds, for a hypothesis, the hypotheses it rests on that changed at the event. */
function supportsChangedIn(
  after: Held,
): (hypothesis: Hypothesis) => readonly Hypothesis[] {
  const changedIds = new Set(after.changes.map((each) => each.hypothesisId));
  const chords = [...after.hypotheses.values()].filter(
    (each) => each.kind === "Chord",
  );
  return (hypothesis) =>
    supportsAmong(
      (id) => after.hypotheses.get(id),
      () => chords,
      hypothesis,
    ).filter((each) => changedIds.has(each.id));
}
