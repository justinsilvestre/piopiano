/**
 * Chords offered behind another chord, its leader: a second reading of notes the leader holds, offered beside it without taking part in choosing the chord preferred.
 * Such a chord is a live chord for whatever reads the chords heard, as numerals, cadences, the screen, and the benchmark do,
 * but no rule of the chord layer weighs it: it is no step of the joint path of chords and the bass, and the opener's, the judge's, and reevaluation's rules leave it out,
 * so it can neither change which chord is preferred nor be preferred itself.
 * Its standing follows its leader's: it ranks one halving of likelihood behind it, and is set aside with it, or where that puts it past the layer's margin.
 * Both are choices of the analysis, not from a source. Its bass is the one the joint path holds under the leader over the same events.
 */
import type { Ranking, Segment } from "#state/harmonicAnalysis/analysis.ts";
import { detourOf, pathWithDetour } from "#state/harmonicAnalysis/detour.ts";
import { withBehindStanding } from "#state/harmonicAnalysis/engine/chordBehindStanding.ts";
import {
  type ChordHypothesis,
  isLive,
  isOfferedBehind,
  type Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { HALVING_SHORTFALLS } from "#state/harmonicAnalysis/engine/likelihood.ts";
import type { Revision } from "#state/harmonicAnalysis/engine/revision.ts";
import type { Heard } from "#state/harmonicAnalysis/observations/heard.ts";
import {
  type Chord,
  chordId,
  entryOf,
  symbolOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";

/** A rule that offers a chord behind a leader, by name, and where the chord it offers stops holding beside the leader. */
export type BehindRule = Readonly<{
  name: string;
  /** The chord offered behind the leader, given the key heard likeliest after the event before, with the condition it meets, or none. */
  offerOf: (
    heard: Heard,
    leader: ChordHypothesis,
    key: Key | undefined,
  ) => Readonly<{ chord: Chord; reason: Reason }> | undefined;
  /** The event at which the chord offered stops holding beside the leader, once heard. */
  endOf: (
    heard: Heard,
    leader: ChordHypothesis,
    chord: Chord,
  ) => number | undefined;
}>;

/** How far a chord offered behind its leader ranks behind it: one halving of likelihood. */
export const BEHIND = HALVING_SHORTFALLS.Chord;

/**
 * The chords offered behind others after the latest event, new and brought up to date, and the chord ranking with each one that stands among its alternatives.
 * A rule offers a chord only behind a leader the ranking prefers, and only where the leader's chord from the same start is not already a chord of its own.
 */
export function chordsBehind(
  heard: Heard,
  hypotheses: Revision,
  ranking: Ranking,
  key: Key | undefined,
  rules: readonly BehindRule[],
  isSettled: (id: string) => boolean,
): Readonly<{ chords: readonly ChordHypothesis[]; ranking: Ranking }> {
  const listed = hypotheses.ofKind("Chord");
  if (rules.length === 0 && !listed.some(isOfferedBehind))
    return { chords: [], ranking };
  const leaders = listed.filter((each) => !isOfferedBehind(each));
  const shortfallOf = shortfallFinder(ranking);
  const isOwnReading = (start: number, chord: Chord) =>
    leaders.some(
      (each) =>
        isLive(each) &&
        each.start === start &&
        chordId(each.chord) === chordId(chord),
    );
  const offered = leaders
    .filter((leader) => isLive(leader) && shortfallOf(leader.id) === 0)
    .flatMap((leader) =>
      rules.flatMap((rule) => {
        const offer = rule.offerOf(heard, leader, key);
        if (offer === undefined) return [];
        const companion = newCompanion(leader, rule.name, offer);
        return hypotheses.has(companion.id) ||
          isOwnReading(leader.start, offer.chord)
          ? []
          : [companion];
      }),
    );
  const chords = [...listed.filter(isOfferedBehind), ...offered]
    .filter((each) => !isSettled(each.id))
    .map((companion) => {
      const leader = hypotheses.get(companion.behind?.leaderId ?? "");
      const rule = rules.find((each) => each.name === companion.behind?.rule);
      return withBehindStanding(heard, companion, {
        leader: leader?.kind === "Chord" ? leader : undefined,
        end:
          leader?.kind === "Chord" && rule !== undefined
            ? rule.endOf(heard, leader, companion.chord)
            : companion.start,
        shortfall: leader === undefined ? undefined : shortfallOf(leader.id),
        hasOwnReading: isOwnReading(companion.start, companion.chord),
        margin: ranking.margin,
      });
    });
  return { chords, ranking: withCompanions(ranking, chords, shortfallOf) };
}

/** A chord offered behind the leader as the rule first offers it, before its standing is worked out. */
function newCompanion(
  leader: ChordHypothesis,
  rule: string,
  { chord, reason }: Readonly<{ chord: Chord; reason: Reason }>,
): ChordHypothesis {
  return {
    ...leader,
    id: `${leader.id}:behind:${rule}:${chordId(chord)}`,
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

/** Finds how far a chord falls behind the best path: nothing where the best path takes it, its shortfall as an alternative, or undefined where the ranking does not hold it. */
function shortfallFinder(ranking: Ranking): (id: string) => number | undefined {
  const onBest = new Set(ranking.best.map((each) => each.id));
  const behind = new Map(
    ranking.alternatives.map((each) => [each.id, each.shortfall]),
  );
  return (id) => (onBest.has(id) ? 0 : behind.get(id));
}

/** The ranking with each live chord offered behind a ranked leader among its alternatives, one halving behind its leader, on the leader's path with it in the leader's place. */
function withCompanions(
  ranking: Ranking,
  chords: readonly ChordHypothesis[],
  shortfallOf: (id: string) => number | undefined,
): Ranking {
  const added = chords.flatMap((companion) => {
    const leaderId = companion.behind?.leaderId ?? "";
    const shortfall = shortfallOf(leaderId);
    if (!isLive(companion) || shortfall === undefined) return [];
    const alternative = ranking.alternatives.find(
      (each) => each.id === leaderId,
    );
    const leaderPath =
      alternative === undefined
        ? ranking.best
        : pathWithDetour(ranking.best, alternative.detour);
    const path = leaderPath.flatMap((segment) =>
      segment.id === leaderId ? inLeadersPlace(segment, companion) : [segment],
    );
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

/** The leader's segment of a path with the chord offered behind it in its place over the chord's span. */
function inLeadersPlace(
  segment: Segment,
  companion: ChordHypothesis,
): readonly Segment[] {
  const from = Math.max(segment.from, companion.start);
  const to = Math.min(segment.to, companion.end ?? segment.to);
  if (to <= from) return [segment];
  return [
    ...(segment.from < from ? [{ ...segment, to: from }] : []),
    { id: companion.id, from, to },
    ...(to < segment.to ? [{ ...segment, from: to }] : []),
  ];
}
