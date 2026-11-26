/**
 * The rules are asked about each leader, a chord the ranking keeps over a stretch of events, on the best path or off it, only while what they read there may change.
 * They are asked again while notes still arrive within a measure of the leader's end, and wherever the leader's record, the chord the path takes before it, the key heard,
 * or the best path up to that point has changed since the event before. Otherwise each rule's offers from the event before stand.
 * A rule that reads the other readings the analysis holds is asked again while notes still arrive within the leader's span,
 * and wherever the leader's record, the chord before it, the key heard, the best path up to the leader's end, or the readings it reads have changed since the event before.
 * Listening for a measure past the stretch is a choice of the analysis: each rule reads the notes no further than that past the chord it is asked about.
 * A leader heard from an earlier event than it was opened at is asked about from both, each as its own stretch (see `leaderAsOpened.ts`).
 */
import type { Segment } from "#state/harmonicAnalysis/analysis.ts";
import type {
  ChordHypothesis,
  Hypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type {
  BehindRule,
  Offer,
} from "#state/harmonicAnalysis/engine/layers/chordsBehind/chordsBehind.ts";
import { leaderAsOpened } from "#state/harmonicAnalysis/engine/layers/chordsBehind/leaderAsOpened.ts";
import type { Heard } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { TOLERANCE } from "#state/harmonicAnalysis/engine/ranking/ranking.ts";
import { type Key, keyId } from "#state/harmonicAnalysis/patterns/key.ts";

/** What the rules offered about each leader at the latest event, and what they read there, kept for the next event. */
export type AskedOffers = Readonly<{
  event: number;
  key: string | undefined;
  path: readonly Segment[];
  byLeader: ReadonlyMap<string, AskedStretch>;
  /** Each leader heard from an earlier event than it was opened at, by id, with the leader as it was heard from where it was opened. */
  asOpened: ReadonlyMap<string, AsOpened>;
}>;

type AsOpened = Readonly<{
  leader: ChordHypothesis;
  opened: ChordHypothesis | undefined;
}>;

/** The leader, the chord the best path takes just before it, each rule's offers about it, and the other readings each rule read there, by rule. */
type AskedStretch = Readonly<{
  leader: ChordHypothesis;
  before: ChordHypothesis | undefined;
  offers: ReadonlyMap<string, readonly Offer[]>;
  read: ReadonlyMap<string, readonly Hypothesis[]>;
}>;

/** Asks the rules about the leaders at the latest event, keeping the offers they made at the event before where nothing they read has changed. */
export function offersAsker(
  heard: Heard,
  path: readonly Segment[],
  key: Key | undefined,
  asked: AskedOffers | undefined,
): Readonly<{
  offersOf: (
    leader: ChordHypothesis,
    before: ChordHypothesis | undefined,
    rules: readonly BehindRule[],
    ask: (rule: BehindRule) => readonly Offer[],
  ) => ReadonlyMap<string, readonly Offer[]>;
  /** The leader as it was heard from the event it was opened at, where it is now heard from an earlier event, the same record while the leader is unchanged. */
  asOpenedOf: (leader: ChordHypothesis) => ChordHypothesis | undefined;
  asked: () => AskedOffers;
}> {
  const keyHeard = key === undefined ? undefined : keyId(key);
  const unchangedUntil =
    asked !== undefined &&
    asked.event === heard.eventIndex - 1 &&
    asked.key === keyHeard &&
    heard.events[heard.eventIndex] !== undefined
      ? firstChange(asked.path, path)
      : Number.NEGATIVE_INFINITY;
  const byLeader = new Map<string, AskedStretch>();
  const asOpened = new Map<string, AsOpened>();
  return {
    offersOf: (leader, before, rules, ask) => {
      const last = asked?.byLeader.get(stretchIdOf(leader));
      const isSameStretch =
        last !== undefined && last.leader === leader && last.before === before;
      const isAsBefore =
        isSameStretch && isPastHearing(heard, leader, unchangedUntil);
      const isHeardThrough =
        isSameStretch && isHeardToItsEnd(heard, leader, unchangedUntil);
      const read = new Map<string, readonly Hypothesis[]>();
      const offers = new Map(
        rules.map((rule) => {
          const readings = rule.othersRead?.(heard, leader);
          if (readings !== undefined) read.set(rule.name, readings);
          const isKept =
            readings === undefined
              ? isAsBefore
              : isHeardThrough &&
                isSameList(last?.read.get(rule.name), readings);
          return [
            rule.name,
            isKept ? (last?.offers.get(rule.name) ?? []) : ask(rule),
          ] as const;
        }),
      );
      byLeader.set(stretchIdOf(leader), { leader, before, offers, read });
      return offers;
    },
    asOpenedOf: (leader) => {
      if (leader.openedAt === undefined) return undefined;
      const last = asked?.asOpened.get(leader.id);
      const found =
        last?.leader === leader
          ? last
          : { leader, opened: leaderAsOpened(heard, leader) };
      asOpened.set(leader.id, found);
      return found.opened;
    },
    asked: () => ({
      event: heard.eventIndex,
      key: keyHeard,
      path,
      byLeader,
      asOpened,
    }),
  };
}

/** The leader's id with the event it is asked about from. */
function stretchIdOf(leader: ChordHypothesis): string {
  return `${leader.id}@${leader.start}`;
}

/**
 * Whether the latest event lies a measure or more past the leader's end, and the best path is unchanged up to that point.
 * The measure is the one in force where the leader ends.
 */
function isPastHearing(
  heard: Heard,
  leader: ChordHypothesis,
  unchangedUntil: number,
): boolean {
  if (leader.end === undefined) return false;
  const ending = heard.events[leader.end];
  if (ending === undefined) return false;
  const limit = ending.onset + ending.measureLength - TOLERANCE;
  for (let event = leader.end; event <= heard.eventIndex; event++)
    if ((heard.events[event]?.onset ?? Number.POSITIVE_INFINITY) >= limit)
      return event <= unchangedUntil;
  return false;
}

/** Whether the leader had ended by the event before, and the best path is unchanged up to its end. */
function isHeardToItsEnd(
  heard: Heard,
  leader: ChordHypothesis,
  unchangedUntil: number,
): boolean {
  return (
    leader.end !== undefined &&
    leader.end <= heard.eventIndex &&
    leader.end <= unchangedUntil
  );
}

/** Whether the two lists hold the same records in the same order. */
function isSameList(
  before: readonly Hypothesis[] | undefined,
  after: readonly Hypothesis[],
): boolean {
  return (
    before !== undefined &&
    before.length === after.length &&
    before.every((each, index) => each === after[index])
  );
}

/** The earliest event at which the two paths take different chords, or take a chord in only one of them. */
function firstChange(
  before: readonly Segment[],
  after: readonly Segment[],
): number {
  for (let index = 0; ; index++) {
    const was = before[index];
    const is = after[index];
    if (was === undefined || is === undefined)
      return Math.min(
        was?.from ?? Number.POSITIVE_INFINITY,
        is?.from ?? Number.POSITIVE_INFINITY,
      );
    if (was.id !== is.id || was.from !== is.from)
      return Math.min(was.from, is.from);
    if (was.to !== is.to) return Math.min(was.to, is.to);
  }
}
