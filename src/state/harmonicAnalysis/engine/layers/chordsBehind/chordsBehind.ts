/**
 * Chords offered behind another chord, its leader: a second reading of notes the leader holds, offered beside it without taking part in choosing the chord preferred.
 * Such a chord is a live chord for whatever reads the chords heard, as numerals, cadences, the screen, and the benchmark do,
 * but no rule of the chord layer weighs it: it is no step of the joint path of chords and the bass, and the opener's, the judge's, and reevaluation's rules leave it out,
 * so it can neither change which chord is preferred nor be preferred itself.
 * Its standing follows its leader's: it ranks one halving of likelihood behind it, and is set aside with it, or where that puts it past the layer's margin.
 * Both are choices of the analysis, not from a source. Its bass is the one the joint path holds under the leader over the same events.
 * It ends with its leader, unless its rule hears its end in the notes alone: then it goes on behind the chords the ranking prefers next, up to its rule's end,
 * and follows the standing of each chord it lies behind.
 * A chord whose rule hears it in the notes alone, as the harmony a lone line implies, stands on its own once offered (see `BehindRule`):
 * where its leader is set aside, closed, or falls past the margin, it goes on over its own span, at the margin of the ranking, behind every reading the ranking keeps.
 * A chord the analysis also hears as a chord of its own from the same start is offered there only, while that reading is live and lasts as long.
 */
import type {
  Alternative,
  Ranking,
  Segment,
} from "#state/harmonicAnalysis/analysis.ts";
import { detourOf, pathWithDetour } from "#state/harmonicAnalysis/detour.ts";
import { segmentsByEvent } from "#state/harmonicAnalysis/engine/collections/segmentsByEvent.ts";
import {
  type ChordHypothesis,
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
import {
  withBehindStanding,
  withOwnStanding,
} from "#state/harmonicAnalysis/engine/layers/chordsBehind/chordBehindStanding.ts";
import {
  endFinder,
  ownEndFinder,
} from "#state/harmonicAnalysis/engine/layers/chordsBehind/copySpan.ts";
import {
  bassAt,
  type Heard,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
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
  /** The notes the chord offered holds up to its end, where they are not its leader's. */
  membersOf?: (
    heard: Heard,
    companion: ChordHypothesis,
    end: number | undefined,
  ) => readonly number[];
  /**
   * Whether the rule's end is heard in the notes rather than in the leader.
   * Such a chord goes on holding where its leader ends first, behind the chords the ranking prefers next, up to its own end.
   */
  endsOnItsOwn?: boolean;
  /**
   * Whether the chord offered rests on the notes alone rather than on its leader, so that it needs none of what it rests on (see `dependence.ts`).
   * Once offered, such a chord keeps its standing where its leader no longer stands:
   * it holds over its own span, up to its rule's end or where the best path takes a chord on its root, over the bass the best path holds there.
   * It then ranks at the margin of the chord ranking, so that it is offered behind every reading the ranking keeps and is never preferred to one.
   * Ranking it there is a choice of the analysis.
   */
  standsOnItsOwn?: boolean;
  /** Whether the rule reads the other readings the analysis holds, besides the notes and the best path, so that it is asked at every event (see `askedOffers.ts`). */
  readsOtherReadings?: boolean;
  /** Whether the rule gives way to the others: it offers no chord that another rule offers behind the same leader from the same start or an earlier one, for at least as long. */
  givesWay?: boolean;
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
  const offered = leaders
    .filter(
      (leader) =>
        isLive(leader) &&
        (tiedBehind.has(leader.id) ||
          isWithinMarginBehind(shortfallOf(leader.id), ranking.margin)),
    )
    .flatMap((leader) => {
      const fromLeader: ChordHypothesis[] = [];
      const before = chordBefore(hypotheses, segmentsAt, leader);
      const offers = asker.offersOf(leader, before, rules, (rule) =>
        offersOf(rule.offerOf(heard, leader, key, before, chordAt)),
      );
      for (const rule of rules)
        for (const offer of offers.get(rule.name) ?? []) {
          const start = offer.start ?? leader.start;
          if (hypotheses.has(copyIdOf(leader, rule.name, offer.chord)))
            continue;
          const companion = newCompanion(heard, leader, rule, {
            ...offer,
            start,
            before: bassesOnPath(heard, hypotheses, segmentsAt, {
              from: start,
              to: leader.start,
            }),
          });
          if (
            !(start < leader.start && isPreferredAt(start, offer.chord)) &&
            !isOwnReading(
              start,
              offer.chord,
              copyEndOf(leader, rule, offer.chord, start).end,
            ) &&
            !(
              rule.givesWay &&
              [
                ...listed,
                ...fromLeader,
                ...copiesOf(hypotheses, leader, rules, offer.chord),
              ].some(
                (each) =>
                  isLive(each) &&
                  isCoveredBy(companion, each) &&
                  lastsAsLong(
                    each.end,
                    copyEndOf(leader, rule, offer.chord, start).end,
                  ),
              )
            )
          )
            fromLeader.push(companion);
        }
      return fromLeader;
    });
  const nextIds = new Map<string, readonly string[]>();
  const ownIds = new Set<string>();
  const ownEndOf = ownEndFinder(heard, chordAt);
  const chords = [...listed.filter(isOfferedBehind), ...offered]
    .filter((each) => !isSettled(each.id))
    .map((companion) => {
      const found = hypotheses.get(companion.behind?.leaderId ?? "");
      const leader = found?.kind === "Chord" ? found : undefined;
      const rule = rules.find((each) => each.name === companion.behind?.rule);
      // The chords preferred next lie on the best path, so the chord offered falls behind it by its leader's shortfall alone.
      const shortfall =
        leader === undefined ? undefined : shortfallOf(leader.id);
      if (
        rule?.standsOnItsOwn === true &&
        !isStanding(leader, shortfall, ranking.margin)
      ) {
        const end = ownEndOf(leader ?? companion, rule, companion);
        ownIds.add(companion.id);
        return withOwnStanding(heard, companion, {
          end,
          memberIds:
            rule.membersOf?.(heard, companion, end) ?? companion.memberIds,
          basses: bassesOnPath(heard, hypotheses, segmentsAt, {
            from: companion.start,
            to: end ?? heard.eventIndex + 1,
          }),
          hasOwnReading: isOwnReading(companion.start, companion.chord, end),
        });
      }
      const { end, next } =
        leader !== undefined && rule !== undefined
          ? copyEndOf(leader, rule, companion.chord, companion.start)
          : { end: companion.start, next: [] };
      nextIds.set(
        companion.id,
        next.map((each) => each.hypothesis.id),
      );
      return withBehindStanding(heard, companion, {
        leader,
        next,
        end,
        memberIds: rule?.membersOf?.(heard, companion, end),
        shortfall,
        hasOwnReading: isOwnReading(companion.start, companion.chord, end),
        margin: ranking.margin,
      });
    });
  return {
    chords,
    ranking: withCompanions(ranking, chords, hypotheses, {
      shortfallOf,
      nextIdsOf: (id) => nextIds.get(id) ?? [],
      ownIds,
    }),
    asked: asker.asked(),
  };
}

/** Whether the leader still stands for the chord offered behind it: it is live, and it does not fall so far behind the best path that the chord offered falls past the margin. */
function isStanding(
  leader: ChordHypothesis | undefined,
  shortfall: number | undefined,
  margin: number,
): boolean {
  return (
    leader !== undefined &&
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

/** Whether a chord offered behind a leader is offered again by the copy given: the same chord behind the same leader, from the same start or an earlier one. */
function isCoveredBy(
  companion: ChordHypothesis,
  each: ChordHypothesis,
): boolean {
  return (
    each.behind !== undefined &&
    each.behind.leaderId === companion.behind?.leaderId &&
    each.start <= companion.start &&
    chordId(each.chord) === chordId(companion.chord)
  );
}

/** The chords the rules offer behind the leader as the chord given, listed or settled. */
function copiesOf(
  hypotheses: Revision,
  leader: ChordHypothesis,
  rules: readonly BehindRule[],
  chord: Chord,
): readonly ChordHypothesis[] {
  return rules.flatMap((rule) => {
    const each = hypotheses.get(copyIdOf(leader, rule.name, chord));
    return each?.kind === "Chord" ? [each] : [];
  });
}

function copyIdOf(leader: ChordHypothesis, rule: string, chord: Chord): string {
  return `${leader.id}:behind:${rule}:${chordId(chord)}`;
}

function offersOf(
  offered: Offer | readonly Offer[] | undefined,
): readonly Offer[] {
  if (offered === undefined) return [];
  return "chord" in offered ? [offered] : offered;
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
 * It rests on its leader, and needs it unless its rule has it stand on its own.
 */
function newCompanion(
  heard: Heard,
  leader: ChordHypothesis,
  rule: BehindRule,
  {
    chord,
    reason,
    start,
    before,
  }: Readonly<{
    chord: Chord;
    reason: Reason;
    start: number;
    before: readonly BassStretch[];
  }>,
): ChordHypothesis {
  return {
    ...leader,
    id: copyIdOf(leader, rule.name, chord),
    start,
    basses:
      before.length === 0 ? leader.basses : bassesUnder(heard, chord, before),
    label: symbolOf(chord),
    pattern: entryOf(chord.quality),
    chord,
    restsOn: [leader.id],
    reasons: [reason],
    pending: [],
    doubts: [],
    behind: {
      leaderId: leader.id,
      rule: rule.name,
      ...(rule.standsOnItsOwn === true ? { standsOnItsOwn: true } : {}),
    },
  };
}

/**
 * The bass the best path holds over a stretch of events, from each event where the note in the bass changes:
 * the bass of the chord the best path takes at each event, or where it takes none, the note in the bass there.
 */
function bassesOnPath(
  heard: Heard,
  hypotheses: Revision,
  segmentsAt: (event: number) => readonly Segment[],
  { from, to }: Readonly<{ from: number; to: number }>,
): readonly BassStretch[] {
  const stretches: BassStretch[] = [];
  for (let event = from; event < to; event++) {
    const noteId =
      bassOnPathAt(hypotheses, segmentsAt, event) ?? bassAt(heard, event)?.id;
    if (event === from || stretches.at(-1)?.noteId !== noteId)
      stretches.push({ from: event, noteId });
  }
  return stretches;
}

function bassOnPathAt(
  hypotheses: Revision,
  segmentsAt: (event: number) => readonly Segment[],
  event: number,
): number | undefined {
  const segment = segmentsAt(event)[0];
  const chord = hypotheses.get(segment?.id ?? "");
  if (chord?.kind !== "Chord") return undefined;
  return chord.basses.filter((each) => each.from <= event).at(-1)?.noteId;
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
 * The ranking with each live chord offered behind a ranked leader among its alternatives, one halving behind its leader,
 * on the leader's path with it in the place of the leader and of the chords preferred next that it goes on behind.
 * A live chord that stands on its own without its leader is among them at the margin, on the best path with it in the place of whatever the path takes over its span.
 */
function withCompanions(
  ranking: Ranking,
  chords: readonly ChordHypothesis[],
  hypotheses: Revision,
  {
    shortfallOf,
    nextIdsOf,
    ownIds,
  }: Readonly<{
    shortfallOf: (id: string) => number | undefined;
    nextIdsOf: (id: string) => readonly string[];
    ownIds: ReadonlySet<string>;
  }>,
): Ranking {
  const alternatives = new Map<string, Alternative>();
  for (const each of ranking.alternatives)
    if (!alternatives.has(each.id)) alternatives.set(each.id, each);
  const added = chords.flatMap((companion) => {
    if (ownIds.has(companion.id))
      return isLive(companion) ? [ownAlternative(ranking, companion)] : [];
    const leaderId = companion.behind?.leaderId ?? "";
    const shortfall = shortfallOf(leaderId);
    const leader = hypotheses.get(leaderId);
    if (
      !isLive(companion) ||
      shortfall === undefined ||
      leader?.kind !== "Chord"
    )
      return [];
    const alternative = alternatives.get(leaderId);
    const leaderPath =
      alternative === undefined
        ? ranking.best
        : pathWithDetour(ranking.best, alternative.detour);
    const path = inLeadersPlace(leaderPath, companion, {
      leader,
      nextIds: nextIdsOf(companion.id),
    });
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
