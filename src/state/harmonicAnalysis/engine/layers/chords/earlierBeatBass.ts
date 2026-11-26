/**
 * Whether a chord heard from a stronger beat before where it opened begins at that beat: where its bass is already there, or no bass sounds there at all.
 * A chord begins as soon as its bass is reached, so a retardation over a new bass belongs to the new chord, not to the chord before (Kostka, Payne & Almén, p. 198),
 * and a dissonance that delays a chord's tone does so over a bass that stays: a suspension holds a tone after the other parts have moved on to the next chord, with its intervals counted from the bass (pp. 195–196),
 * accented embellishing tones and the cadential six-four delay a harmony over a single bass note (Burstein & Straus, pp. 228, 233, 285, 287; Kostka, Payne & Almén, p. 135).
 * Chords and the bass line generally move together (Kostka, Payne & Almén, pp. 172–173), so where the bass on the beat moves when the new chord's notes arrive, the chord before holds until it moves.
 * The bass heard is the real bass, told by metric placement, duration and register, under the higher notes of a figure (pp. 115, 134):
 * it counts as present at an event where it still sounds or its own hand strikes a note there, and a bass only carried by the ear through a rest of its hand tells nothing.
 * The strong beat rule is shown on a beat where the left hand rests, the chord entering only on the next beat (Temperley, *Cognition*, pp. 150–151, Figure 6.8).
 * Hearing the chord from the beat must not make a six-four chord of it that the music does not sound, since a six-four outside its set uses is incorrect in the style (Kostka, Payne & Almén, pp. 133, 135–140):
 * a triad whose fifth is the bass there is heard from the beat only over a pedal, a bass already there before the beat, or where its fifth is the lowest note where it opened.
 * A note outside the chord at the beat delays one of its members only where the two have different letter names:
 * a suspension or retardation resolves by a second (pp. 195, 198), and the same letter raised or lowered is a chromatic alteration, not a second.
 */

import { delayingResolutionOf } from "#state/harmonicAnalysis/engine/layers/embellishments/accentedDissonance.ts";
import {
  bassAt,
  type Heard,
  nextInLine,
  soundingAt,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  type Chord,
  familyOf,
  memberIndexOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";

/**
 * Whether the chord, opened at `start` and heard from the stronger `beat` before it, is heard from the beat over the bass sounding there,
 * given the pitch class of the pedal point beneath it at the beat, where the rule of the earlier beginning hears one (see `behindEarlierBeat.ts`).
 */
export function isHeardFromBeatOverItsBass(
  heard: Heard,
  chord: Chord,
  {
    beat,
    start,
    pedal,
  }: Readonly<{ beat: number; start: number; pedal: number | undefined }>,
): boolean {
  return (
    isBassHeldToOpening(heard, chord, { beat, start, pedal }) &&
    isWithoutNewSixFour(heard, chord, { beat, start }) &&
    delaysOnlyBySeconds(heard, chord, { beat, start })
  );
}

/** Whether every bass present from the beat up to the opening has the pitch class of the bass at the opening, and that is a member of the chord or the pedal given. */
function isBassHeldToOpening(
  heard: Heard,
  chord: Chord,
  {
    beat,
    start,
    pedal,
  }: Readonly<{ beat: number; start: number; pedal: number | undefined }>,
): boolean {
  const bass = bassAt(heard, start)?.pitchClass;
  if (bass === undefined) return true;
  const isOwnBass = memberIndexOf(chord, bass) !== undefined || bass === pedal;
  for (let event = beat; event <= start; event++) {
    const present = presentBassAt(heard, event);
    if (present !== undefined && (present.pitchClass !== bass || !isOwnBass))
      return false;
  }
  return true;
}

/** Whether a triad heard from the beat is not made a six-four there: its fifth is not the bass present there, or was the bass before it, or is the lowest note at the opening. */
function isWithoutNewSixFour(
  heard: Heard,
  chord: Chord,
  { beat, start }: Readonly<{ beat: number; start: number }>,
): boolean {
  const bass = presentBassAt(heard, beat);
  if (
    familyOf(chord) !== "Triad" ||
    bass === undefined ||
    memberIndexOf(chord, bass.pitchClass) !== 2
  )
    return true;
  const lowest = lowestOf(soundingAt(heard, start));
  return (
    bassAt(heard, beat - 1)?.pitchClass === bass.pitchClass ||
    lowest?.pitchClass === bass.pitchClass
  );
}

/** Whether no note outside the chord sounding at the beat above its bass goes on to a member of the chord with its own letter name. */
function delaysOnlyBySeconds(
  heard: Heard,
  chord: Chord,
  { beat, start }: Readonly<{ beat: number; start: number }>,
): boolean {
  const bass = bassAt(heard, beat);
  return soundingAt(heard, beat).every((note) => {
    if (
      note.id === bass?.id ||
      memberIndexOf(chord, note.pitchClass) !== undefined
    )
      return true;
    const after =
      delayingResolutionOf(heard, note, start) ?? nextInLine(heard, note);
    return (
      after === undefined ||
      after.eventIndex > start ||
      memberIndexOf(chord, after.pitchClass) === undefined ||
      after.spelling.letter !== note.spelling.letter
    );
  });
}

/** The bass at the event where it is present there: still sounding, or with its own hand striking a note there. */
function presentBassAt(heard: Heard, event: number): ObservedNote | undefined {
  const bass = bassAt(heard, event);
  if (bass === undefined) return undefined;
  const isSounding = soundingAt(heard, event).some(
    (note) => note.id === bass.id,
  );
  const isHandStriking = (heard.events[event]?.struckIds ?? []).some(
    (id) => heard.observations.notes[id]?.hand === bass.hand,
  );
  return isSounding || isHandStriking ? bass : undefined;
}

function lowestOf(notes: readonly ObservedNote[]): ObservedNote | undefined {
  return notes.reduce<ObservedNote | undefined>(
    (lowest, note) =>
      lowest === undefined || note.midi < lowest.midi ? note : lowest,
    undefined,
  );
}
