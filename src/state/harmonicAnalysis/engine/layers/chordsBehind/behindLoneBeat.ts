/**
 * The chord that follows a lone note: where the chord the ranking prefers opens after a beat that begins with one pitch class sounding alone, in one voice or in octaves,
 * and the chord holds that pitch class, the chord is offered from that beat as well, behind itself (see `chordsBehind.ts`),
 * in the place of the chord the best path takes over the lone beat, or of no chord.
 * An unaccompanied melody implies harmonies that its notes alone do not name: a note may imply any of the chords that hold it,
 * and the listener chooses among them by the harmonies heard around it (Temperley, *Cognition*, pp. 159–160),
 * so the lone note may already belong to the chord heard next. Naming the harmony of a lone line is a matter of interpretation, and other readings are possible
 * (Kostka, Payne & Almén, p. 213), so this reading is offered beside the chord the best path takes there.
 * A change of chord costs less the stronger the beat it falls on (Temperley, *Cognition*, p. 157), so a change heard on a beat at least as strong as the opening costs no more.
 * The source gives no reason to reach back past such a beat, so the lone beat is the nearest beat before the opening that the meter accents at least as strongly,
 * and it lies at most one measure before it. Both bounds are choices of the analysis.
 * From the lone beat up to the opening, the path takes one chord or none, some note sounds throughout,
 * and every note sounding is a member of the chord, a dissonance that delays one, or a weaker ornamental note, as for a chord heard from an earlier beat (see `behindEarlierBeat.ts`).
 * A lone note never sounds an augmented sixth, so no augmented sixth chord is offered from one (see `augmentedSixthHeard.ts`).
 * The chord offered ends where the chord it is offered behind ends.
 */

import type { ChordHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isAugmentedSixthHeardAt } from "#state/harmonicAnalysis/engine/layers/chordsBehind/augmentedSixthHeard.ts";
import { isHeardFromBeat } from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindEarlierBeat.ts";
import type { BehindRule } from "#state/harmonicAnalysis/engine/layers/chordsBehind/chordsBehind.ts";
import { isBeatStart } from "#state/harmonicAnalysis/engine/layers/chordsBehind/leaderBeats.ts";
import {
  type Heard,
  soundingAt,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { pitchClassesOf } from "#state/harmonicAnalysis/patterns/chord.ts";

/** Times closer than this are the same time. */
const TOLERANCE = 1 / 1024;

export const behindLoneBeat: BehindRule = {
  name: "loneBeat",
  offerOf: (heard, leader, _key, _before, chordAt) => {
    const beat = loneBeatBefore(heard, leader, chordAt);
    if (beat === undefined) return undefined;
    return {
      chord: leader.chord,
      start: beat.event,
      reason: {
        condition:
          "The beat begins with this note alone, and the chord that follows holds it, so the chord may already begin here.",
        isMet: true,
        noteIds: beat.notes.map((note) => note.id),
      },
    };
  },
  endOf: () => undefined,
  givesWay: true,
};

/** The beat the leader may be heard from, with the notes sounding as it begins, where one qualifies. */
function loneBeatBefore(
  heard: Heard,
  leader: ChordHypothesis,
  chordAt: (event: number) => ChordHypothesis | undefined,
): Readonly<{ event: number; notes: readonly ObservedNote[] }> | undefined {
  const event = nearestBeatAsStrong(heard, leader.start);
  if (event === undefined) return undefined;
  const notes = soundingAt(heard, event);
  const pitchClasses = new Set(notes.map((note) => note.pitchClass));
  const [only] = pitchClasses;
  const running = chordAt(event)?.id;
  for (let each = event + 1; each < leader.start; each++)
    if (chordAt(each)?.id !== running) return undefined;
  return pitchClasses.size === 1 &&
    only !== undefined &&
    notes.some((note) => note.eventIndex === event) &&
    pitchClassesOf(leader.chord).includes(only) &&
    isAugmentedSixthHeardAt(heard, leader.chord, event) &&
    isHeardFromBeat(heard, leader.chord, { beat: event, start: leader.start })
    ? { event, notes }
    : undefined;
}

/** The nearest event before the one given that begins a beat the meter accents at least as strongly, at most one measure before it. */
function nearestBeatAsStrong(heard: Heard, start: number): number | undefined {
  const at = heard.events[start];
  if (at === undefined) return undefined;
  const earliest = at.onset - at.measureLength - TOLERANCE;
  for (let index = start - 1; index >= 0; index--) {
    const each = heard.events[index];
    if (each === undefined || each.onset < earliest) return undefined;
    if (isBeatStart(each) && each.metricWeight >= at.metricWeight) return index;
  }
  return undefined;
}
