/**
 * The triad before its seventh: where the chord the ranking prefers is a dominant seventh chord whose triad belongs to the key heard while its seventh does not,
 * and its seventh is first heard after the beat the chord begins in, the major triad on its root is offered behind it (see `chordsBehind.ts`) up to where the seventh is first struck.
 * Where the seventh of a chord occupies only a portion of the chord's duration, the chord may be labelled either as a seventh chord or as a triad with a nonchord tone,
 * and either analysis is correct (Kostka, Payne & Almén, p. 219); a chord seventh approached as a passing tone may be analyzed as a nonchord tone (p. 247).
 * For V⁷ the two labels name the same harmony, so the dominant seventh chord of the key is left out.
 * Off the dominant, the seventh is what tells a secondary dominant from the diatonic triad on its root: V/IV sounds like I, so V⁷/IV is the usual form (p. 257),
 * and a secondary dominant is told by its altered notes (pp. 258–259). So the rule asks that the triad be diatonic and the seventh chord not,
 * which leaves out a VII in minor, which usually acts as V/III anyway (p. 257), and a triad that is itself a secondary dominant, such as V/V.
 * The notes of a beat-long figure are understood as if they sounded at once (Burstein & Straus, p. 125; Kostka, Payne & Almén, pp. 115–116),
 * so a seventh struck within the beat the chord begins in sounds with the chord from its start, as in an arpeggio.
 * Asking that the seventh enter after that beat, rather than drop out before the chord ends, is a choice of the analysis.
 * The chord offered holds the leader's notes and ends where the seventh is first struck, since until then the notes are the triad's alone, which sounds like I.
 * Ending it there rather than with the leader is a choice of the analysis.
 */

import type {
  Hypothesis,
  NumeralHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { soundingBetween } from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindEarlierBeat.ts";
import type { BehindRule } from "#state/harmonicAnalysis/engine/layers/chordsBehind/chordsBehind.ts";
import {
  eventOf,
  type Heard,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  modulo,
  pitchClassOf,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import {
  type Chord,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import { isDiatonic } from "#state/harmonicAnalysis/patterns/key.ts";
import { isTonic } from "#state/harmonicAnalysis/patterns/numeral.ts";

/** A minor seventh, in semitones. */
const MINOR_SEVENTH = 10;

/** Times closer than this are the same time. */
const TOLERANCE = 1 / 1024;

export const behindTriadBeforeSeventh: BehindRule = {
  name: "triadBeforeSeventh",
  offerOf: (heard, leader, key) => {
    if (key === undefined || leader.chord.quality !== "DominantSeventh")
      return undefined;
    const triad: Chord = { root: leader.chord.root, quality: "Major" };
    if (!isDiatonic(triad, key) || isDiatonic(leader.chord, key))
      return undefined;
    const first = firstSeventhOf(heard, triad, leader.start, leader.end);
    if (
      first === undefined ||
      first.onset < endOfBeatAt(heard, leader.start) - TOLERANCE
    )
      return undefined;
    const notes = soundingBetween(heard, leader.start, first.eventIndex);
    const members = pitchClassesOf(triad);
    return {
      chord: triad,
      reason: {
        condition:
          "The seventh of the chord preferred comes in only after the beat the chord begins in, and without it the notes make this chord of the key.",
        isMet: true,
        noteIds: notes
          .filter((note) => members.includes(note.pitchClass))
          .map((note) => note.id),
      },
    };
  },
  endOf: (heard, leader, chord, start) =>
    firstSeventhOf(heard, chord, start, leader.end)?.eventIndex,
  membersOf: (heard, companion, end) => {
    const members = pitchClassesOf(companion.chord);
    return soundingBetween(heard, companion.start, end ?? heard.eventIndex + 1)
      .filter((note) => members.includes(note.pitchClass))
      .map((note) => note.id);
  },
};

/** Whether the numeral reads as its key's tonic a triad this rule offers behind the seventh chord on its root: a tonic heard before its seventh. */
export function isTonicBeforeItsSeventh(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  numeral: NumeralHypothesis,
): boolean {
  const chord = hypotheses.get(numeral.chordId);
  return (
    chord?.kind === "Chord" &&
    chord.behind?.rule === behindTriadBeforeSeventh.name &&
    isTonic(numeral.numeral)
  );
}

/** The first note sounding from the start given up to the end given that is a minor seventh above the triad's root, held into the start or struck after it. */
function firstSeventhOf(
  heard: Heard,
  triad: Chord,
  start: number,
  end: number | undefined,
): ObservedNote | undefined {
  const seventh = modulo(pitchClassOf(triad.root) + MINOR_SEVENTH, 12);
  return soundingBetween(heard, start, end ?? heard.eventIndex + 1).find(
    (note) => note.pitchClass === seventh,
  );
}

/** When the beat the event falls in ends, as a beat of the time signature counts it. */
function endOfBeatAt(heard: Heard, event: number): number {
  const at = eventOf(heard, event);
  if (at === undefined) return Number.POSITIVE_INFINITY;
  const beat = Math.floor(
    (at.onset - at.measureStart) / at.beatLength + TOLERANCE,
  );
  return at.measureStart + (beat + 1) * at.beatLength;
}
