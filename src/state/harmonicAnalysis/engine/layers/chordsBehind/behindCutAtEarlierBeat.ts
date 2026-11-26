/**
 * The chord cut at the earlier beat: where the chord the ranking prefers is heard from a stronger beat before the event where it also opened (see `behindEarlierBeat.ts`),
 * and the chord before ends at that beat on the best path, the chord before is offered behind it (see `chordsBehind.ts`) from that beat up to where the later chord opened.
 * Chord spans are preferred to begin on strong beats (Temperley, *Cognition*, p. 151), which moves the change to the beat,
 * but the notes there belong to both chords, and the compatibility rule does not settle which chord notes two chords share belong to (p. 150).
 * Accented embellishing tones may delay the full arrival of a harmony (Burstein & Straus, p. 285), so where the new chord's tones arrive is a matter of hearing,
 * and the chord before, held until they arrive, stays a way of hearing the notes.
 * Up to one measure between the beat and the later opening follows the rule of the earlier beginning, a choice of the analysis.
 */

import type {
  ChordHypothesis,
  Hypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  isHeardFromBeat,
  membersAmong,
} from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindEarlierBeat.ts";
import type { BehindRule } from "#state/harmonicAnalysis/engine/layers/chordsBehind/chordsBehind.ts";
import {
  bassAt,
  type Heard,
  lastEventHeard,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { soundingBetween } from "#state/harmonicAnalysis/engine/observations/heardBetween.ts";
import { chordId } from "#state/harmonicAnalysis/patterns/chord.ts";

/** The rule over the hypotheses as they stand after the chords are ranked at the latest event. */
export function behindCutAtEarlierBeat(
  hypotheses: ReadonlyMap<string, Hypothesis>,
): BehindRule {
  const laterOpeningOf = (heard: Heard, leader: ChordHypothesis) =>
    laterOpening(heard, hypotheses, leader);
  return {
    name: "cutAtEarlierBeat",
    othersRead: (heard, leader) => {
      const later = laterOpeningOf(heard, leader);
      return later === undefined ? [] : [later];
    },
    offerOf: (heard, leader, _key, before) => {
      const later = laterOpeningOf(heard, leader);
      if (
        before === undefined ||
        later === undefined ||
        chordId(before.chord) === chordId(leader.chord)
      )
        return undefined;
      const notes = membersAmong(
        before.chord,
        soundingBetween(heard, leader.start, later.start),
      );
      if (notes.length === 0) return undefined;
      return {
        chord: before.chord,
        reason: {
          condition:
            "The chord after it can be heard from this stronger beat, but its own notes arrive only later, and this chord's notes go on sounding until then.",
          isMet: true,
          noteIds: notes.map((note) => note.id),
        },
      };
    },
    endOf: (heard, leader) => laterOpeningOf(heard, leader)?.start,
  };
}

/**
 * The leader's chord opened at a later event, up to one measure after the leader's start, as a chord of its own heard from that start,
 * the earliest where several are. The leader is already heard from its start, so the bass there is taken as it was heard, a pedal point where it is no member.
 */
function laterOpening(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  leader: ChordHypothesis,
): ChordHypothesis | undefined {
  const id = chordId(leader.chord);
  const beat = heard.events[leader.start];
  if (beat === undefined) return undefined;
  for (let event = leader.start + 1; event <= lastEventHeard(heard); event++) {
    if ((heard.events[event]?.onset ?? 0) >= beat.onset + beat.measureLength)
      break;
    const later = hypotheses.get(`chord:${event}:${id}`);
    if (
      later?.kind === "Chord" &&
      isHeardFromBeat(
        heard,
        leader.chord,
        { beat: leader.start, start: event },
        bassAt(heard, leader.start)?.pitchClass,
      )
    )
      return later;
  }
  return undefined;
}
