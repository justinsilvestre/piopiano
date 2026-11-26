/**
 * Chords offered behind another chord, its leader: a second reading of notes the leader holds, offered beside it without taking part in choosing the chord preferred.
 * Such a chord is a live chord for whatever reads the chords heard, as numerals, cadences, the screen, and the benchmark do,
 * but no rule of the chord layer weighs it: it is no step of the joint path of chords and the bass, and the opener's, the judge's, and reevaluation's rules leave it out,
 * so it can neither change which chord is preferred nor be preferred itself.
 * There is one such chord for each chord and start, whichever rules offer it and behind whichever leaders: it lists each of them as a reason.
 * While a reason's leader stands, the reason ranks one halving of likelihood behind it, a choice of the analysis, not from a source.
 * Once offered, each reason stands on its own: where its leader is set aside, closed, or falls past the layer's margin,
 * it goes on over its own span, at the margin of the ranking, behind every reading the ranking keeps, until the best path takes the same harmony there.
 * A second reading is worth offering wherever two analyses are roughly equal in score (Temperley, *Cognition*, pp. 219–222), and each rule's own source speaks of the notes, not of the chord preferred over them,
 * so a reading does not lose its standing because the chord it was first offered behind does. Ranking it at the margin is a choice of the analysis.
 * The chord stands as its best reason does, ranks behind that reason's leader where it stands,
 * and holds up to the latest end of the reasons that stand that well, so that it stays offered while some rule still offers it.
 * Its notes are the members of its chord heard within its own span, and its bass is the one the best path holds there.
 * A reason ends with its leader, unless its rule hears its end in the notes alone: then it goes on behind the chords the ranking prefers next, up to its rule's end.
 * A chord the analysis also hears as a chord of its own from the same start is offered there only, while that reading is live and lasts as long.
 * A leader heard from an earlier event than it was opened at is asked about from both events, so that nothing offered behind it from where it was opened is lost.
 */
import type {
  Alternative,
  Ranking,
  Segment,
} from "#state/harmonicAnalysis/analysis.ts";
import { detourOf, pathWithDetour } from "#state/harmonicAnalysis/detour.ts";
import { segmentsByEvent } from "#state/harmonicAnalysis/engine/collections/segmentsByEvent.ts";
import {
  type BehindReason,
  type ChordHypothesis,
  type Hypothesis,
  isLive,
  isOfferedBehind,
  type Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { bassesUnder } from "#state/harmonicAnalysis/engine/layers/chords/bassUnder.ts";
import type { BassStretch } from "#state/harmonicAnalysis/engine/layers/chords/chordBassRanking.ts";
import {
  type AskedOffers,
  offersAsker,
} from "#state/harmonicAnalysis/engine/layers/chordsBehind/askedOffers.ts";
import { isBuiltOnDecorations } from "#state/harmonicAnalysis/engine/layers/chordsBehind/builtOnDecorations.ts";
import {
  behindStandingOf,
  bestReasonsOf,
  decoratingStanding,
  endedStanding,
  latestEnd,
  ownStandingOf,
  type ReasonStanding,
  withStatus,
} from "#state/harmonicAnalysis/engine/layers/chordsBehind/chordBehindStanding.ts";
import {
  bassesOnPath,
  endFinder,
  ownEndFinder,
  withCopySpan,
} from "#state/harmonicAnalysis/engine/layers/chordsBehind/copySpan.ts";
import type { Heard } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { HALVING_SHORTFALLS } from "#state/harmonicAnalysis/engine/ranking/likelihood.ts";
import { TOLERANCE } from "#state/harmonicAnalysis/engine/ranking/ranking.ts";
import type { Revision } from "#state/harmonicAnalysis/engine/revision.ts";
import {
  type Chord,
  chordId,
  entryOf,
  symbolOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";

/** A chord a rule offers behind a leader, with the condition it meets, and the event it begins at where that is not the leader's start. */
export type Offer = Readonly<{ chord: Chord; reason: Reason; start?: number }>;

/** A rule that offers a chord behind a leader, by name, and where the chord it offers stops holding beside the leader. */
export type BehindRule = Readonly<{
  name: string;
  /**
   * The chord or chords offered behind the leader, or none,
   * given the key heard likeliest after the event before, the chord the best path takes just before the leader, where the path changes chord at the leader's start,
   * and the chord the best path takes at any event.
   * Each begins where the leader begins, unless the rule gives another event.
   */
  offerOf: (
    heard: Heard,
    leader: ChordHypothesis,
    key: Key | undefined,
    before: ChordHypothesis | undefined,
    chordAt: (event: number) => ChordHypothesis | undefined,
  ) => Offer | readonly Offer[] | undefined;
  /** The event at which the chord offered from the start given stops holding beside the leader, once heard. */
  endOf: (
    heard: Heard,
    leader: ChordHypothesis,
    chord: Chord,
    start: number,
  ) => number | undefined;
  /**
   * Whether the rule's end is heard in the notes rather than in the leader.
   * Such a chord goes on holding where its leader ends first, behind the chords the ranking prefers next, up to its own end.
   */
  endsOnItsOwn?: boolean;
  /**
   * Whether any chord on the root of the chord offered that holds its triad names the harmony it names, so that it stops holding on its own where the best path takes one.
   * Otherwise it stops where the best path takes the same chord.
   */
  namedByItsRoot?: boolean;
  /**
   * The other readings the analysis holds that the rule reads about the leader, besides the notes and the best path,
   * so that it is asked again wherever one of them changes (see `askedOffers.ts`).
   */
  othersRead?: (heard: Heard, leader: ChordHypothesis) => readonly Hypothesis[];
  /**
   * Whether the rule's source hears passing and neighbour tones as members of the chord it offers, as a passing or neighbour chord's does.
   * Otherwise the chord stops holding for the rule once its dissonant member is heard only as such tones (see `builtOnDecorations.ts`).
   */
  hearsDecorationsAsMembers?: boolean;
}>;

/** How far a chord offered behind its leader ranks behind it: one halving of likelihood. */
export const BEHIND = HALVING_SHORTFALLS.Chord;

/**
 * The chords offered behind others after the latest event, new and brought up to date, the chord ranking with each one that stands among its alternatives,
 * and what the rules offered, for the next event.
 * A rule offers a chord behind every live leader the ranking keeps, preferred or not, as long as a chord one halving behind that leader stays within the layer's margin,
 * and behind one tied with a reading of its root that the ranking lists first (`tiedBehind`, see `sameRootTies.ts`);
 * and only where the same chord from the same start is not already a live chord of its own that lasts as long.
 * A second reading is worth offering wherever two analyses are roughly equal in score (Temperley, *Cognition*, p. 219), whichever of them is preferred,
 * and no rule's own source asks that the reading it doubts be the one preferred; asking only about preferred leaders was a choice, now given up.
 */
export function chordsBehind(
  heard: Heard,
  hypotheses: Revision,
  ranking: Ranking,
  key: Key | undefined,
  rules: readonly BehindRule[],
  isSettled: (id: string) => boolean,
  tiedBehind: ReadonlySet<string> = new Set(),
  asked?: AskedOffers,
): Readonly<{
  chords: readonly ChordHypothesis[];
  ranking: Ranking;
  asked?: AskedOffers;
}> {
  const listed = hypotheses.ofKind("Chord");
  if (rules.length === 0 && !listed.some(isOfferedBehind))
    return { chords: [], ranking };
  const asker = offersAsker(heard, ranking.best, key, asked);
  const leaders = listed.filter((each) => !isOfferedBehind(each));
  const shortfallOf = shortfallFinder(ranking);
  const segmentsAt = segmentsByEvent(ranking.best);
  const chordAt = (event: number) => {
    const chord = hypotheses.get(segmentsAt(event)[0]?.id ?? "");
    return chord?.kind === "Chord" ? chord : undefined;
  };
  const copyEndOf = endFinder(heard, hypotheses, segmentsAt);
  const leadersByStart = new Map<number, ChordHypothesis[]>();
  for (const each of leaders)
    leadersByStart.set(each.start, [
      ...(leadersByStart.get(each.start) ?? []),
      each,
    ]);
  const isOwnReading = (start: number, chord: Chord, end: number | undefined) =>
    (leadersByStart.get(start) ?? []).some(
      (each) =>
        isLive(each) &&
        chordId(each.chord) === chordId(chord) &&
        lastsAsLong(each.end, end),
    );
  const isPreferredAt = (start: number, chord: Chord) =>
    segmentsAt(start).some((segment) => {
      const each = hypotheses.get(segment.id);
      return each?.kind === "Chord" && chordId(each.chord) === chordId(chord);
    });
  const copies = new Map(
    listed.filter(isOfferedBehind).map((each) => [each.id, each]),
  );
  const asking = leaders.filter(
    (each) =>
      isLive(each) &&
      (tiedBehind.has(each.id) ||
        isWithinMarginBehind(shortfallOf(each.id), ranking.margin)),
  );
  const askedFrom = asking.flatMap((each) => {
    const opened = asker.asOpenedOf(each);
    return opened === undefined
      ? [{ leader: each, chordAt }]
      : [
          { leader: each, chordAt },
          { leader: opened, chordAt: chordAtAsOpened(chordAt, each, opened) },
        ];
  });
  for (const { leader, chordAt } of askedFrom) {
    const before = chordBefore(hypotheses, segmentsAt, leader);
    const offers = asker.offersOf(leader, before, rules, (rule) =>
      offersOf(rule.offerOf(heard, leader, key, before, chordAt)),
    );
    for (const rule of rules)
      for (const offer of offers.get(rule.name) ?? []) {
        const start = offer.start ?? leader.start;
        const id = copyIdOf(offer.chord, start);
        const existing = copies.get(id) ?? settledCopyOf(hypotheses, id);
        if (
          (existing !== undefined &&
            (isSettled(id) || hasReason(existing, rule, leader))) ||
          (start < leader.start && isPreferredAt(start, offer.chord)) ||
          isOwnReading(
            start,
            offer.chord,
            copyEndOf(leader, rule, offer.chord, start).end,
          )
        )
          continue;
        const reason = {
          leaderId: leader.id,
          rule: rule.name,
          offeredOn: offer.reason,
        };
        copies.set(
          id,
          existing === undefined
            ? newCompanion(heard, leader, {
                id,
                chord: offer.chord,
                start,
                reason,
                before: bassesOnPath(heard, hypotheses, segmentsAt, {
                  from: start,
                  to: leader.start,
                }),
              })
            : withReason(existing, reason),
        );
      }
  }
  const ownEndOf = ownEndFinder(heard, chordAt);
  /** How one reason has the chord stand, and where it would place the chord in the ranking. */
  const reasonStandingOf = (
    companion: ChordHypothesis,
    reason: BehindReason,
  ): ReasonPlace => {
    const found = hypotheses.get(reason.leaderId);
    const leader = found?.kind === "Chord" ? found : undefined;
    const rule = rules.find((each) => each.name === reason.rule);
    // The chords preferred next lie on the best path, so the chord offered falls behind it by its leader's shortfall alone.
    const shortfall = leader === undefined ? undefined : shortfallOf(leader.id);
    const { chord, start } = companion;
    if (rule === undefined)
      return { reason, standing: endedStanding(start, start) };
    if (
      rule.hearsDecorationsAsMembers !== true &&
      isBuiltOnDecorations(heard, companion, {
        hypotheses,
        chords: () => hypotheses.liveOfKind("Chord"),
      })
    )
      return { reason, standing: decoratingStanding(start) };
    if (
      leader === undefined ||
      !isStanding(leader, shortfall, ranking.margin)
    ) {
      const end = ownEndOf(leader, rule, companion);
      return {
        reason,
        placement: { kind: "Own" },
        standing: ownStandingOf(start, {
          end,
          hasOwnReading: isOwnReading(start, chord, end),
        }),
      };
    }
    const { end, next } = copyEndOf(leader, rule, chord, start);
    return {
      reason,
      ...(shortfall === undefined
        ? {}
        : {
            placement: {
              kind: "Behind",
              leader,
              shortfall,
              nextIds: next.map((each) => each.hypothesis.id),
            },
          }),
      standing: behindStandingOf(start, {
        end,
        hasOwnReading: isOwnReading(start, chord, end),
      }),
    };
  };
  const placements = new Map<string, Placement>();
  const chords = [...copies.values()]
    .filter((each) => !isSettled(each.id))
    .map((companion) => {
      const standings = (companion.behind?.reasons ?? []).map((reason) =>
        reasonStandingOf(companion, reason),
      );
      const best = bestReasonsOf(standings.map((each) => each.standing)).map(
        (index) => standings[index] as ReasonPlace,
      );
      const placing = bestPlaced(best, ranking.margin);
      if (placing?.placement !== undefined)
        placements.set(companion.id, placing.placement);
      return withMergedStanding(heard, withLeader(companion, placing?.reason), {
        best,
        basses: (end) =>
          bassesOnPath(heard, hypotheses, segmentsAt, {
            from: companion.start,
            to: end ?? heard.eventIndex + 1,
          }),
      });
    });
  return {
    chords,
    ranking: withCompanions(ranking, chords, placements),
    asked: asker.asked(),
  };
}

/** Where a chord offered behind others is placed in the ranking: behind the leader of one of its reasons, or at the margin, where it stands on its own. */
type Placement =
  | Readonly<{ kind: "Own" }>
  | Readonly<{
      kind: "Behind";
      leader: ChordHypothesis;
      shortfall: number;
      /** The chords preferred after the leader that the chord offered goes on behind. */
      nextIds: readonly string[];
    }>;

/** One reason for a chord offered behind others, how it has the chord stand, and where it would place the chord in the ranking, if anywhere. */
type ReasonPlace = Readonly<{
  reason: BehindReason;
  standing: ReasonStanding;
  placement?: Placement;
}>;

/**
 * The chord offered, standing as the reasons given stand, which all stand equally well: with their conditions,
 * and unless they close it, over its span up to the latest of their ends.
 */
function withMergedStanding(
  heard: Heard,
  companion: ChordHypothesis,
  {
    best,
    basses,
  }: Readonly<{
    best: readonly ReasonPlace[];
    basses: (end: number | undefined) => readonly BassStretch[];
  }>,
): ChordHypothesis {
  const offeredOn = best.map((each) => each.reason.offeredOn);
  const first = best[0]?.standing;
  const status = first?.status ?? "Closed";
  if (status === "Closed")
    return withStatus(companion, status, {
      offeredOn,
      finding: first?.finding,
    });
  const end = latestEnd(best.map((each) => each.standing.end));
  const spanned = withCopySpan(heard, companion, { end, basses: basses(end) });
  if (status === "Unlikely")
    return withStatus(spanned, status, { offeredOn, finding: first?.finding });
  return withStatus(spanned, end === undefined ? "Open" : "Ended", {
    offeredOn,
  });
}

/** Of the reasons given, the one that places the chord nearest the best path, the first of those that place it equally near. */
function bestPlaced(
  reasons: readonly ReasonPlace[],
  margin: number,
): ReasonPlace | undefined {
  const shortfallOf = (placement: Placement | undefined) => {
    if (placement === undefined) return Number.POSITIVE_INFINITY;
    return placement.kind === "Own" ? margin : placement.shortfall + BEHIND;
  };
  let best: ReasonPlace | undefined;
  for (const each of reasons)
    if (
      best === undefined ||
      shortfallOf(each.placement) < shortfallOf(best.placement)
    )
      best = each;
  return best;
}

/** The chord offered, named as ranked behind the leader of the reason given. */
function withLeader(
  companion: ChordHypothesis,
  reason: BehindReason | undefined,
): ChordHypothesis {
  if (companion.behind === undefined || reason === undefined) return companion;
  return {
    ...companion,
    behind: {
      ...companion.behind,
      leaderId: reason.leaderId,
      rule: reason.rule,
    },
  };
}

/** Whether the rule already offers the chord behind the leader. */
function hasReason(
  companion: ChordHypothesis,
  rule: BehindRule,
  leader: ChordHypothesis,
): boolean {
  return (companion.behind?.reasons ?? []).some(
    (each) => each.rule === rule.name && each.leaderId === leader.id,
  );
}

/** The chord offered, with one more rule offering it behind a leader, which it now rests on as well. */
function withReason(
  companion: ChordHypothesis,
  reason: BehindReason,
): ChordHypothesis {
  const behind = companion.behind;
  if (behind === undefined) return companion;
  return {
    ...companion,
    restsOn: companion.restsOn.includes(reason.leaderId)
      ? companion.restsOn
      : [...companion.restsOn, reason.leaderId],
    behind: {
      ...behind,
      reasons: [...behind.reasons, reason],
    },
  };
}

/**
 * Whether the leader still stands for the chord offered behind it: it is live, and it does not fall so far behind the best path that the chord offered falls past the margin,
 * where the ranking still holds it.
 */
function isStanding(
  leader: ChordHypothesis,
  shortfall: number | undefined,
  margin: number,
): boolean {
  return (
    isLive(leader) &&
    (shortfall === undefined || shortfall + BEHIND <= margin + TOLERANCE)
  );
}

/** Whether a chord one halving behind a leader with the shortfall given would rank within the margin, where the ranking holds the leader at all. */
function isWithinMarginBehind(
  shortfall: number | undefined,
  margin: number,
): boolean {
  return shortfall !== undefined && shortfall + BEHIND <= margin + TOLERANCE;
}

/** Whether a span ending as first given lasts at least as long as one ending as second given, where an end not yet heard lasts longest. */
function lastsAsLong(
  first: number | undefined,
  second: number | undefined,
): boolean {
  if (first === undefined) return true;
  return second !== undefined && first >= second;
}

/** The chord offered under the id given that the analysis no longer lists among the chords it works through, once settled, if there is one. */
function settledCopyOf(
  hypotheses: Revision,
  id: string,
): ChordHypothesis | undefined {
  const found = hypotheses.get(id);
  return found?.kind === "Chord" ? found : undefined;
}

/** The id of the chord offered from the start given, whichever rules offer it. */
function copyIdOf(chord: Chord, start: number): string {
  return `behind:${chordId(chord)}:${start}`;
}

function offersOf(
  offered: Offer | readonly Offer[] | undefined,
): readonly Offer[] {
  if (offered === undefined) return [];
  return "chord" in offered ? [offered] : offered;
}

/**
 * The chord the best path takes at each event, as it was before the leader was heard from an earlier event than it was opened at:
 * no chord where the path takes the leader before the event it was opened at.
 */
function chordAtAsOpened(
  chordAt: (event: number) => ChordHypothesis | undefined,
  leader: ChordHypothesis,
  opened: ChordHypothesis,
): (event: number) => ChordHypothesis | undefined {
  return (event) => {
    const chord = chordAt(event);
    return event < opened.start && chord?.id === leader.id ? undefined : chord;
  };
}

/** The chord the best path takes at the event before the leader begins, where the path changes chord at the leader's start. */
function chordBefore(
  hypotheses: Revision,
  segmentsAt: (event: number) => readonly Segment[],
  leader: ChordHypothesis,
): ChordHypothesis | undefined {
  const segment = segmentsAt(leader.start - 1)[0];
  const chord = hypotheses.get(segment?.id ?? "");
  return segment?.to === leader.start && chord?.kind === "Chord"
    ? chord
    : undefined;
}

/**
 * A chord offered behind the leader as the rule first offers it, before its standing is worked out,
 * with the bass the best path holds from its start up to the leader's, where it begins before the leader.
 * It rests on its leader, but does not need it, and is heard from where it begins.
 */
function newCompanion(
  heard: Heard,
  leader: ChordHypothesis,
  {
    id,
    chord,
    start,
    reason,
    before,
  }: Readonly<{
    id: string;
    chord: Chord;
    start: number;
    reason: BehindReason;
    before: readonly BassStretch[];
  }>,
): ChordHypothesis {
  const { openedAt: _, ...heardAs } = leader;
  return {
    ...heardAs,
    id,
    start,
    basses:
      before.length === 0 ? leader.basses : bassesUnder(heard, chord, before),
    label: symbolOf(chord),
    pattern: entryOf(chord.quality),
    chord,
    restsOn: [leader.id],
    reasons: [reason.offeredOn],
    pending: [],
    doubts: [],
    behind: {
      leaderId: leader.id,
      rule: reason.rule,
      reasons: [reason],
    },
  };
}

/** Finds how far a chord falls behind the best path: nothing where the best path takes it, its shortfall as an alternative, or undefined where the ranking does not hold it. */
function shortfallFinder(ranking: Ranking): (id: string) => number | undefined {
  const onBest = new Set(ranking.best.map((each) => each.id));
  const behind = new Map(
    ranking.alternatives.map((each) => [each.id, each.shortfall]),
  );
  return (id) => (onBest.has(id) ? 0 : behind.get(id));
}

/**
 * The ranking with each live chord offered behind others among its alternatives, as the reason that places it nearest the best path places it:
 * one halving behind that reason's leader, on the leader's path with it in the place of the leader and of the chords preferred next that it goes on behind,
 * or, where that reason stands on its own without its leader, at the margin, on the best path with it in the place of whatever the path takes over its span.
 */
function withCompanions(
  ranking: Ranking,
  chords: readonly ChordHypothesis[],
  placements: ReadonlyMap<string, Placement>,
): Ranking {
  const alternatives = new Map<string, Alternative>();
  for (const each of ranking.alternatives)
    if (!alternatives.has(each.id)) alternatives.set(each.id, each);
  const added = chords.flatMap((companion) => {
    const placement = placements.get(companion.id);
    if (!isLive(companion) || placement === undefined) return [];
    if (placement.kind === "Own") return [ownAlternative(ranking, companion)];
    const { leader, shortfall, nextIds } = placement;
    const alternative = alternatives.get(leader.id);
    const leaderPath =
      alternative === undefined
        ? ranking.best
        : pathWithDetour(ranking.best, alternative.detour);
    const path = inLeadersPlace(leaderPath, companion, { leader, nextIds });
    return [
      {
        id: companion.id,
        shortfall: shortfall + BEHIND,
        detour: detourOf(ranking.best, path),
      },
    ];
  });
  if (added.length === 0) return ranking;
  return {
    ...ranking,
    alternatives: [...ranking.alternatives, ...added].sort(
      (one, other) => one.shortfall - other.shortfall,
    ),
  };
}

/**
 * The leader's path with the chord offered behind it in the leader's place over the chord's span,
 * in the place of the chords the path takes before the leader, where it begins before the leader,
 * and in the place of the chords preferred next that it goes on behind, as far as the path takes them straight after the leader.
 */
function inLeadersPlace(
  path: readonly Segment[],
  companion: ChordHypothesis,
  {
    leader: { id: leaderId, start: leaderStart },
    nextIds,
  }: Readonly<{ leader: ChordHypothesis; nextIds: readonly string[] }>,
): readonly Segment[] {
  const leader = path.find((segment) => segment.id === leaderId);
  if (leader === undefined) return path;
  const from =
    companion.start < leaderStart
      ? companion.start
      : Math.max(leader.from, companion.start);
  const reach = reachThrough(path, leader, nextIds);
  const to = Math.min(reach, companion.end ?? reach);
  if (to <= from) return path;
  if (to <= leader.from)
    return withSegmentOver(path, companion.id, { from, to });
  return path.flatMap((segment) => {
    if (segment.to <= from || to <= segment.from) return [segment];
    return [
      ...(segment.from < from ? [{ ...segment, to: from }] : []),
      ...(segment.id === leaderId ? [{ id: companion.id, from, to }] : []),
      ...(to < segment.to ? [{ ...segment, from: to }] : []),
    ];
  });
}

/** Where the path stops taking the leader, followed straight away by the chords given in turn. */
function reachThrough(
  path: readonly Segment[],
  leader: Segment,
  nextIds: readonly string[],
): number {
  let reach = leader.to;
  for (const id of nextIds) {
    const next = path.find((each) => each.id === id && each.from === reach);
    if (next === undefined) return reach;
    reach = next.to;
  }
  return reach;
}

/** The chord offered that stands on its own as an alternative at the margin, in the place of whatever the best path takes over its span. */
function ownAlternative(
  ranking: Ranking,
  companion: ChordHypothesis,
): Alternative {
  const from = companion.start;
  const to = Math.max(
    companion.end ?? ranking.best.at(-1)?.to ?? from + 1,
    from + 1,
  );
  return {
    id: companion.id,
    shortfall: ranking.margin,
    detour: detourOf(
      ranking.best,
      withSegmentOver(ranking.best, companion.id, { from, to }),
    ),
  };
}

/** The path with the chord offered in place of whatever it takes over a stretch, where the path may take no chord at all. */
function withSegmentOver(
  path: readonly Segment[],
  id: string,
  { from, to }: Readonly<{ from: number; to: number }>,
): readonly Segment[] {
  const outside = path.flatMap((segment) =>
    segment.to <= from || to <= segment.from
      ? [segment]
      : [
          ...(segment.from < from ? [{ ...segment, to: from }] : []),
          ...(to < segment.to ? [{ ...segment, from: to }] : []),
        ],
  );
  return [...outside, { id, from, to }].sort(
    (one, other) => one.from - other.from,
  );
}
