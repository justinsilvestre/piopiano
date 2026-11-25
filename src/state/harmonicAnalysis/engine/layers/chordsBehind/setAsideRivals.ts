/**
 * The chords that the rules keeping set-aside chords behind a leader weigh: every chord whose span meets the leader's span heard so far,
 * settled or not, other than chords offered behind others.
 * Every such rule reads the same chords, so they are worked out once for each leader at an event and handed to each rule.
 */
import {
  type ChordHypothesis,
  type Hypothesis,
  isOfferedBehind,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  type Heard,
  lastEventHeard,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { meeting } from "#state/harmonicAnalysis/engine/revision.ts";

/** The chords whose span meets the leader's span heard so far, the earliest first. */
export type RivalsOf = (
  heard: Heard,
  leader: ChordHypothesis,
) => readonly ChordHypothesis[];

/** Finds the chords beside each leader among the hypotheses given, working them out once for each leader and each moment heard. */
export function rivalsFinder(
  hypotheses: ReadonlyMap<string, Hypothesis>,
): RivalsOf {
  const known = new WeakMap<
    ChordHypothesis,
    Readonly<{ heard: Heard; rivals: readonly ChordHypothesis[] }>
  >();
  return (heard, leader) => {
    const found = known.get(leader);
    if (found?.heard === heard) return found.rivals;
    const last =
      leader.end === undefined ? lastEventHeard(heard) : leader.end - 1;
    const rivals = chordsMeeting(hypotheses, leader.start, last);
    known.set(leader, { heard, rivals });
    return rivals;
  };
}

/** The chords, other than those offered behind others, whose span meets the events given, settled or not, the earliest first. */
export function chordsMeeting(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  from: number,
  to: number,
): readonly ChordHypothesis[] {
  return meeting(hypotheses, ["Chord"], from, to)
    .filter(
      (each): each is ChordHypothesis =>
        each.kind === "Chord" && !isOfferedBehind(each),
    )
    .sort((one, other) => one.start - other.start);
}
