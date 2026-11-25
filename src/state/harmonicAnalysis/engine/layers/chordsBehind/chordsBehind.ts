/**
 * Chords offered behind another chord, its leader: a second reading of notes the leader holds, offered beside it without taking part in choosing the chord preferred.
 * Such a chord is a live chord for whatever reads the chords heard, as numerals, cadences, the screen, and the benchmark do,
 * but no rule of the chord layer weighs it: it is no step of the joint path of chords and the bass, and the opener's, the judge's, and reevaluation's rules leave it out,
 * so it can neither change which chord is preferred nor be preferred itself.
 * Its standing follows its leader's: it ranks one halving of likelihood behind it, and is set aside with it, or where that puts it past the layer's margin.
 * Both are choices of the analysis, not from a source. Its bass is the one the joint path holds under the leader over the same events.
 * It ends with its leader, unless its rule hears its end in the notes alone: then it goes on behind the chords the ranking prefers next, up to its rule's end,
 * and follows the standing of each chord it lies behind.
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
  type NextLeader,
  withBehindStanding,
} from "#state/harmonicAnalysis/engine/layers/chordsBehind/chordBehindStanding.ts";
import {
  bassAt,
  type Heard,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { pitchClassOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import { HALVING_SHORTFALLS } from "#state/harmonicAnalysis/engine/ranking/likelihood.ts";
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
 * A rule offers a chord only behind a leader the ranking prefers, or one tied with a reading of its root that the ranking lists first (`tiedBehind`, see `sameRootTies.ts`),
 * and only where the same chord from the same start is not already a live chord of its own that lasts as long.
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
  const spanOf = spanFinder(heard, hypotheses, segmentsAt);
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
        (shortfallOf(leader.id) === 0 || tiedBehind.has(leader.id)),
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
          const companion = newCompanion(heard, leader, rule.name, {
            ...offer,
            start,
            before: bassesBefore(heard, hypotheses, segmentsAt, leader, start),
          });
          if (
            !(start < leader.start && isPreferredAt(start, offer.chord)) &&
            !isOwnReading(
              start,
              offer.chord,
              spanOf(leader, rule, offer.chord, start).end,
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
                    spanOf(leader, rule, offer.chord, start).end,
                  ),
              )
            )
          )
            fromLeader.push(companion);
        }
      return fromLeader;
    });
  const nextIds = new Map<string, readonly string[]>();
  const chords = [...listed.filter(isOfferedBehind), ...offered]
    .filter((each) => !isSettled(each.id))
    .map((companion) => {
      const found = hypotheses.get(companion.behind?.leaderId ?? "");
      const leader = found?.kind === "Chord" ? found : undefined;
      const rule = rules.find((each) => each.name === companion.behind?.rule);
      const { end, next } =
        leader !== undefined && rule !== undefined
          ? spanOf(leader, rule, companion.chord, companion.start)
          : { end: companion.start, next: [] };
      nextIds.set(
        companion.id,
        next.map((each) => each.hypothesis.id),
      );
      // The chords preferred next lie on the best path, so the chord offered falls behind it by its leader's shortfall alone.
      const shortfall =
        leader === undefined ? undefined : shortfallOf(leader.id);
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
    }),
    asked: asker.asked(),
  };
}

/**
 * Finds where a chord offered from the start given stops holding, and the chords the ranking prefers after its leader that it goes on behind.
 * It ends at the earlier of its leader's end and its rule's, unless its rule hears its end on its own:
 * then it goes on past its leader's end behind each chord the best path takes next, up to its rule's end,
 * or until the best path takes no chord, or takes a chord on the root of the chord offered.
 * Such a chord names the harmony the chord offered names, as each of these rules holds where it offers none behind a leader on its own root.
 */
function spanFinder(
  heard: Heard,
  hypotheses: Revision,
  segmentsAt: (event: number) => readonly Segment[],
): (
  leader: ChordHypothesis,
  rule: BehindRule,
  chord: Chord,
  start: number,
) => Readonly<{ end: number | undefined; next: readonly NextLeader[] }> {
  return (leader, rule, chord, start) => {
    const ruleEnd = rule.endOf(heard, leader, chord, start);
    if (
      !rule.endsOnItsOwn ||
      leader.end === undefined ||
      (ruleEnd !== undefined && ruleEnd <= leader.end)
    )
      return { end: earlierEnd(leader.end, ruleEnd), next: [] };
    const next: NextLeader[] = [];
    let event = leader.end;
    while (
      event <= heard.eventIndex &&
      (ruleEnd === undefined || event < ruleEnd)
    ) {
      const segment = segmentsAt(event)[0];
      const hypothesis = hypotheses.get(segment?.id ?? "");
      if (
        segment === undefined ||
        hypothesis?.kind !== "Chord" ||
        !isLive(hypothesis) ||
        pitchClassOf(hypothesis.chord.root) === pitchClassOf(chord.root)
      )
        return { end: event, next };
      next.push({ hypothesis, from: event });
      event = segment.to;
    }
    return { end: ruleEnd, next };
  };
}

function earlierEnd(
  first: number | undefined,
  second: number | undefined,
): number | undefined {
  if (first === undefined) return second;
  return second === undefined ? first : Math.min(first, second);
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
 */
function newCompanion(
  heard: Heard,
  leader: ChordHypothesis,
  rule: string,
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
    id: copyIdOf(leader, rule, chord),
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
    behind: { leaderId: leader.id, rule },
  };
}

/**
 * The bass the best path holds from the start given up to the leader's start, from each event where the note in the bass changes:
 * the bass of the chord the best path takes at each event, or where it takes none, the note in the bass there.
 */
function bassesBefore(
  heard: Heard,
  hypotheses: Revision,
  segmentsAt: (event: number) => readonly Segment[],
  leader: ChordHypothesis,
  start: number,
): readonly BassStretch[] {
  const stretches: BassStretch[] = [];
  for (let event = start; event < leader.start; event++) {
    const noteId =
      bassOnPathAt(hypotheses, segmentsAt, event) ?? bassAt(heard, event)?.id;
    if (event === start || stretches.at(-1)?.noteId !== noteId)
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
 */
function withCompanions(
  ranking: Ranking,
  chords: readonly ChordHypothesis[],
  hypotheses: Revision,
  {
    shortfallOf,
    nextIdsOf,
  }: Readonly<{
    shortfallOf: (id: string) => number | undefined;
    nextIdsOf: (id: string) => readonly string[];
  }>,
): Ranking {
  const alternatives = new Map<string, Alternative>();
  for (const each of ranking.alternatives)
    if (!alternatives.has(each.id)) alternatives.set(each.id, each);
  const added = chords.flatMap((companion) => {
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
    return withSegmentBefore(path, companion.id, { from, to });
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

/** The path with the chord offered in place of whatever it takes over a stretch that ends before the leader begins, where the path may take no chord at all. */
function withSegmentBefore(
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
