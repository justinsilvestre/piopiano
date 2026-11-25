/**
 * The rules are asked about each stretch of the best path, a chord the ranking prefers from one event to another, only while what they read there may change.
 * They are asked again while notes still arrive within a measure of the stretch's end, and wherever the chord, the chord before it, the key heard,
 * or the best path up to that point has changed since the event before. Otherwise each rule's offers from the event before stand.
 * A rule that reads the other readings the analysis holds is asked at every event.
 * Listening for a measure past the stretch is a choice of the analysis: each rule reads the notes no further than that past the chord it is asked about.
 */
import type { Segment } from "#state/harmonicAnalysis/analysis.ts";
import type { ChordHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type {
  BehindRule,
  Offer,
} from "#state/harmonicAnalysis/engine/layers/chordsBehind/chordsBehind.ts";
import type { Heard } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { TOLERANCE } from "#state/harmonicAnalysis/engine/ranking/ranking.ts";
import { type Key, keyId } from "#state/harmonicAnalysis/patterns/key.ts";

/** What the rules offered about each stretch at the latest event, and what they read there, kept for the next event. */
export type AskedOffers = Readonly<{
  event: number;
  key: string | undefined;
  path: readonly Segment[];
  byLeader: ReadonlyMap<string, AskedStretch>;
}>;

/** The chord a stretch of the best path takes, the chord the path takes just before it, and each rule's offers about it, by rule. */
type AskedStretch = Readonly<{
  leader: ChordHypothesis;
  before: ChordHypothesis | undefined;
  offers: ReadonlyMap<string, readonly Offer[]>;
}>;

/** Asks the rules about the stretches of the best path at the latest event, keeping the offers they made at the event before where nothing they read has changed. */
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
  return {
    offersOf: (leader, before, rules, ask) => {
      const last = asked?.byLeader.get(leader.id);
      const isAsBefore =
        last !== undefined &&
        last.leader === leader &&
        last.before === before &&
        isPastHearing(heard, leader, unchangedUntil);
      const offers = new Map(
        rules.map((rule) => [
          rule.name,
          isAsBefore && !rule.readsOtherReadings
            ? (last.offers.get(rule.name) ?? [])
            : ask(rule),
        ]),
      );
      byLeader.set(leader.id, { leader, before, offers });
      return offers;
    },
    asked: () => ({ event: heard.eventIndex, key: keyHeard, path, byLeader }),
  };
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
