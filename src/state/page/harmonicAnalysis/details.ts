/** What the analysis page says in words about the chosen hypothesis: what it rests on and competes with, and its story so far. */
import { compare } from "#core/compare.ts";
import {
  type Analysis,
  dependentIdsAt,
  groundIdsAt,
  type Hypothesis,
  hypothesisOf,
  leaderIdsAt,
  type RevisionKind,
  rivalIdsOf,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  type Belief,
  beliefsAt,
  type Change,
  heardUntil,
  historyOf,
  likelihoodIn,
  spanUntil,
} from "#state/harmonicAnalysis/belief.ts";
import type { Rank } from "#state/harmonicAnalysis/beliefRank.ts";
import { spanLabel } from "#state/harmonicAnalysis/position.ts";
import {
  type Beginning,
  otherBeginningsOf,
} from "#state/page/harmonicAnalysis/beginnings.ts";
import { droppedStretchesOf } from "#state/page/harmonicAnalysis/droppedKeys.ts";
import {
  chordsTakenInFinder,
  isHeldHarmony,
} from "#state/page/harmonicAnalysis/heldHarmony.ts";
import { interpretationFollowed } from "#state/page/harmonicAnalysis/interpretations.ts";
import { rankShownFinder } from "#state/page/harmonicAnalysis/lanePlacement.ts";
import {
  lastHeardFirst,
  lastRuledOutFirst,
  nearestFirst,
} from "#state/page/harmonicAnalysis/related.ts";

export type Details = Readonly<{
  hypothesis: Hypothesis;
  /** Absent while the hypothesis has not been proposed yet at the current event. */
  held: Held | undefined;
  /** For a key, the music it was offered for at first and has been dropped from since, with why it was offered and where it was dropped. */
  dropped: readonly Readonly<{ place: string; reason: string }>[];
}>;

export type Held = Readonly<{
  belief: Belief;
  /** How the hypothesis stands next to the others, for the word that says how likely it is. */
  rank: Rank;
  place: string;
  /** Its revisions so far, oldest first. */
  history: readonly Change[];
  /** For a held harmony, the chords it takes in, in the order heard; they are neither what it rests on nor what it competes with. */
  takesIn: readonly Belief[];
  /** For a group or phrase, the other places where the same group or phrase may begin, from the earliest; they are not listed as what it competes with. */
  beginnings: readonly Beginning[];
  /**
   * The hypotheses proposed so far that it takes for granted, that take it for granted, those over the music heard last first,
   * and that it competes with, each name once and the likeliest first.
   */
  restsOn: readonly Belief[];
  carries: readonly Belief[];
  rivals: readonly Belief[];
  /** The rivals the notes have ruled out, each name once and those ruled out last first. */
  ruledOut: readonly Belief[];
}>;

export function detailsOf(
  analysis: Analysis,
  eventIndex: number,
  chosenId: string | undefined,
): Details | undefined {
  const hypothesis =
    chosenId === undefined ? undefined : hypothesisOf(analysis, chosenId);
  if (hypothesis === undefined) return undefined;
  const beliefs = beliefsAt(analysis, eventIndex);
  const belief = beliefs.find((each) => each.hypothesis.id === hypothesis.id);
  const memberIds = interpretationFollowed(
    analysis,
    eventIndex,
    chosenId,
  )?.memberIds;
  const takesIn =
    belief && isHeldHarmony(hypothesis)
      ? chordsTakenInFinder(analysis, eventIndex, memberIds)(belief)
      : [];
  /** A chord taken in, the same chord heard from an earlier beat (a tail of its bar), or another reading that reads the same as one taken in. */
  const isTakenIn = (each: Belief) =>
    takesIn.some(
      (taken) =>
        taken.hypothesis.id === each.hypothesis.id ||
        (leaderIdsAt(analysis, eventIndex, each.hypothesis).includes(
          taken.hypothesis.id,
        ) &&
          each.span.start < taken.span.start) ||
        isSameReading(each, taken),
    );
  const among = (ids: readonly string[]) =>
    namedOnce(
      beliefs.filter(
        (each) => ids.includes(each.hypothesis.id) && !isTakenIn(each),
      ),
    );
  const beginnings =
    belief === undefined ? [] : otherBeginningsOf(analysis, eventIndex, belief);
  const isOther = (each: Belief) =>
    belief === undefined ||
    (!isSameReading(each, belief) &&
      !beginnings.some(
        (beginning) => beginning.belief.hypothesis.id === each.hypothesis.id,
      ));
  const until = heardUntil(analysis, eventIndex);
  return {
    hypothesis,
    dropped: droppedStretchesOf(analysis, eventIndex, hypothesis.id),
    held: belief && {
      belief,
      rank: rankShownFinder(analysis, eventIndex, memberIds)(belief),
      place: spanLabel(analysis, spanTakingIn(belief, takesIn, until)),
      history: historySince(
        analysis,
        eventIndex,
        belief,
        firstHearingOf(beliefs, belief),
      ),
      takesIn,
      beginnings,
      restsOn: among(groundIdsAt(analysis, eventIndex, hypothesis.id)),
      carries: lastHeardFirst(
        among(dependentIdsAt(analysis, eventIndex, hypothesis.id)),
      ),
      rivals: nearestFirst(
        among(rivalIdsOf(analysis, hypothesis.id)).filter(
          (each) => each.standing !== "RuledOut" && isOther(each),
        ),
      ),
      ruledOut: lastRuledOutFirst(
        analysis,
        eventIndex,
        among(rivalIdsOf(analysis, hypothesis.id)).filter(
          (each) => each.standing === "RuledOut" && isOther(each),
        ),
      ),
    },
  };
}

/** The stretch a reading covers, heard by the given time: from the first reading it takes in to the end of the last, where it takes any in. */
function spanTakingIn(
  belief: Belief,
  takesIn: readonly Belief[],
  until: number,
): Readonly<{ start: number; end: number }> {
  const first = takesIn[0];
  const last = takesIn.at(-1);
  if (first === undefined || last === undefined)
    return spanUntil(belief.span, until);
  return {
    start: first.span.start,
    end: spanUntil(last.span, until).end,
  };
}

/**
 * Whether another reading reads the same as the one given: of the same row and name, beginning where it does, whatever its end.
 * The analysis may propose a reading again as a new hypothesis, as when a chord is heard to begin again after a rival or to end elsewhere,
 * and the two then compete over where it ends. Listed among the rivals of the one given, such a reading would read as a rival of itself.
 */
function isSameReading(other: Belief, belief: Belief): boolean {
  return (
    other !== belief &&
    other.hypothesis.layer === belief.hypothesis.layer &&
    other.hypothesis.label === belief.hypothesis.label &&
    other.span.start === belief.span.start
  );
}

/** The first reading proposed that reads the same as the one given, where one was proposed before it. */
function firstHearingOf(
  beliefs: readonly Belief[],
  belief: Belief,
): Belief | undefined {
  return beliefs
    .filter(
      (each) =>
        each.emergedAt < belief.emergedAt && isSameReading(each, belief),
    )
    .sort((one, other) => one.emergedAt - other.emergedAt)[0];
}

/**
 * The revisions of a reading, from where the first reading that reads the same was proposed: that one's until the reading given was proposed, then its own.
 * Its own proposal then only places the reading's stretch anew, so it is told as such.
 */
function historySince(
  analysis: Analysis,
  eventIndex: number,
  belief: Belief,
  first: Belief | undefined,
): readonly Change[] {
  const own = historyOf(analysis, belief.hypothesis.id, eventIndex);
  if (first === undefined) return own;
  return [
    ...historyOf(analysis, first.hypothesis.id, eventIndex).filter(
      (change) => change.eventIndex < belief.emergedAt,
    ),
    ...own.map((change) =>
      change.revision.kind === "Emergence"
        ? { ...change, revision: { ...change.revision, kind: RESEGMENTED } }
        : change,
    ),
  ];
}

/**
 * The beliefs with each reading named once: of those with the same name in the same row that begin together, such as one chord
 * read with several endings, only the one that stands best, and of those the likeliest. They keep the order given.
 */
function namedOnce(beliefs: readonly Belief[]): readonly Belief[] {
  const best = new Map<string, Belief>();
  const nameOf = ({ hypothesis, span }: Belief) =>
    JSON.stringify([hypothesis.layer, hypothesis.label, span.start]);
  const orderOf = (belief: Belief) =>
    [STANDING_ORDER[belief.standing], -belief.likelihood] as const;
  for (const belief of beliefs) {
    const known = best.get(nameOf(belief));
    if (known === undefined || compare(orderOf(belief), orderOf(known)) < 0)
      best.set(nameOf(belief), belief);
  }
  return beliefs.filter((belief) => best.get(nameOf(belief)) === belief);
}

const RESEGMENTED: RevisionKind = "Resegmentation";

const STANDING_ORDER = { Live: 0, SetAside: 1, RuledOut: 2 } as const;

/**
 * How likely a hypothesis was after each event from the one that proposed it to the given one, as points of a chart:
 * the index of each event that changed its likelihood, and the likelihood from then until the next point.
 */
export function likelihoodCurve(
  analysis: Analysis,
  hypothesisId: string,
  eventIndex: number,
): readonly (readonly [eventIndex: number, likelihood: number])[] {
  const points: (readonly [number, number])[] = [];
  for (let index = 0; index <= eventIndex; index++) {
    const likelihood = likelihoodIn(analysis, hypothesisId, index);
    if (likelihood !== undefined && likelihood !== points.at(-1)?.[1])
      points.push([index, likelihood]);
  }
  const last = points.at(-1);
  return last === undefined ? [] : [...points, [eventIndex + 1, last[1]]];
}
