/**
 * Bass hypotheses: which note is the bass, the lowest voice of the texture (Kostka, Payne & Almén, p. 21).
 * Wherever the note observed in the bass is not the note of a bass hypothesis already open, it opens one.
 * The notes of another line struck above a bass that rests do not become the bass (see `outerVoices.ts`), so they open none,
 * but where the resting bass's own hand strikes a chord it is no member of, the chord's lowest note opens a rival bass hypothesis as it is struck.
 * A bass note goes on being the bass through its rests and through the higher notes of its line, which may only fill in the chord (p. 115),
 * until a lower note sounds, the same note is struck again, its line strikes a note on as strong a beat as its own,
 * its hand strikes a note of any line on as strong a beat once it has stopped sounding, since the bass is the texture's lowest part (pp. 115, 134),
 * its line moves on by step once it has stopped sounding, which the analysis hears as the bass part carrying a melodic line (p. 134),
 * or it has been silent for as long as the analysis assumes a bass is heard through rests.
 * Which of the rival readings holds is the ranking's to say, from the note's metric placement, duration, and register (p. 134).
 */

import { assumptions } from "#state/harmonicAnalysis/engine/assumptions.ts";
import { struckAt } from "#state/harmonicAnalysis/engine/chordJudge.ts";
import type {
  BassHypothesis,
  ChordHypothesis,
  Hypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { ofKinds } from "#state/harmonicAnalysis/engine/revision.ts";
import {
  bassAt,
  eventOf,
  type Heard,
  nextInLine,
  noteOf,
  previousInLine,
  soundingAt,
} from "#state/harmonicAnalysis/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/observations/observations.ts";
import { isStep, nameOf } from "#state/harmonicAnalysis/observations/pitch.ts";
import {
  chordsContaining,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import {
  bass,
  bassConditions,
} from "#state/harmonicAnalysis/patterns/voice.ts";

/**
 * The bass hypotheses the latest event changes or opens. A bass gives way where a lower note sounds, its note is struck again,
 * its line steps on or its hand strikes again on as strong a beat after it has stopped, or it has been silent too long.
 * Where the note observed in the bass is not the note of a bass going on, it opens a bass hypothesis.
 * A bass still going on is a rival to it from there, as the same bass heard on.
 * Where the bass heard through its rest is no member of a chord its hand strikes, the chord's lowest note opens a bass hypothesis as a rival to it.
 */
export function revisedBasses(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
): readonly BassHypothesis[] {
  const going = ofKinds(hypotheses, ["Bass"]).flatMap((each) =>
    each.kind === "Bass" && each.end === undefined ? [each] : [],
  );
  const updated = going.map((each) => updatedBass(heard, each));
  const isGoingOn = (note: ObservedNote) =>
    updated.some((each) => each.end === undefined && each.noteId === note.id);
  const lowest = bassAt(heard, heard.eventIndex);
  const rival =
    lowest === undefined
      ? undefined
      : lowestOfChordStruckOverHeldBass(heard, lowest);
  const opening = [lowest, rival].filter(
    (note): note is ObservedNote => note !== undefined && !isGoingOn(note),
  );
  return [...updated, ...opening.map((note) => opened(heard, note))];
}

/**
 * The lowest of the notes the held bass's hand strikes together at the latest event, where the bass has stopped sounding
 * and those notes sound a chord the held bass is not a member of.
 * Kostka tells the real bass by its metric placement, duration, and register (Kostka, Payne & Almén, p. 134),
 * and the notes an accompaniment plays one at a time within a chord only fill it in, creating no inversion (p. 115);
 * notes struck together as a chord of their own are no such filling, so their lowest note rivals the held bass from the moment it is struck.
 */
function lowestOfChordStruckOverHeldBass(
  heard: Heard,
  held: ObservedNote,
): ObservedNote | undefined {
  const event = eventOf(heard, heard.eventIndex);
  if (event === undefined || held.end > event.onset) return undefined;
  const struck = struckAt(heard, heard.eventIndex).filter(
    (each) => each.hand === held.hand,
  );
  const lowest = struck.at(-1);
  if (struck.length < 2 || lowest === undefined) return undefined;
  const chords = chordsContaining(lowest.spelling).filter((chord) =>
    struck.every((each) => pitchClassesOf(chord).includes(each.pitchClass)),
  );
  return chords.length > 0 &&
    !chords.some((chord) => pitchClassesOf(chord).includes(held.pitchClass))
    ? lowest
    : undefined;
}

function updatedBass(heard: Heard, hypothesis: BassHypothesis): BassHypothesis {
  const note = noteOf(heard, hypothesis.noteId);
  const end = note === undefined ? undefined : givenUpAt(heard, note);
  if (end === undefined) return hypothesis;
  return {
    ...hypothesis,
    end: Math.max(end, hypothesis.start + 1),
    status: hypothesis.status === "Open" ? "Ended" : hypothesis.status,
  };
}

/** The event at which the note stops being the bass, as the latest event shows, if it does. */
function givenUpAt(heard: Heard, note: ObservedNote): number | undefined {
  const event = eventOf(heard, heard.eventIndex);
  if (event === undefined || note.eventIndex === heard.eventIndex)
    return undefined;
  const isLowerSounding = soundingAt(heard, heard.eventIndex).some(
    (each) => each.midi < note.midi,
  );
  const isStruckAgain = struckAt(heard, heard.eventIndex).some(
    (each) => each.midi === note.midi,
  );
  const isSilentTooLong =
    note.end <= event.onset &&
    event.onset >=
      note.onset +
        event.measureLength *
          assumptions.measuresAnOuterVoiceIsHeardThroughRests;
  // An accompaniment figure's notes above the bass fall on weaker beats; a note of the bass's own line on as strong a beat moves the bass on (Kostka, p. 134).
  const next = nextInLine(heard, note);
  const isMovedOn =
    next?.eventIndex === heard.eventIndex &&
    event.metricWeight >= (eventOf(heard, note.eventIndex)?.metricWeight ?? 0);
  if (
    isLowerSounding ||
    isStruckAgain ||
    isSilentTooLong ||
    isMovedOn ||
    isTakenOverByItsHand(heard, note)
  )
    return heard.eventIndex;
  return note.end <= event.onset ? steppedOnFrom(heard, note) : undefined;
}

/** Whether, once the note has stopped sounding, its hand strikes a note at the latest event on a beat at least as strong as the note's own. */
function isTakenOverByItsHand(heard: Heard, note: ObservedNote): boolean {
  const event = eventOf(heard, heard.eventIndex);
  return (
    event !== undefined &&
    note.end <= event.onset &&
    event.metricWeight >=
      (eventOf(heard, note.eventIndex)?.metricWeight ?? 0) &&
    struckAt(heard, heard.eventIndex).some((each) => each.hand === note.hand)
  );
}

/**
 * Where the given note's line begins to move by step, if a note struck at the latest event continues the line by step:
 * the event of the note the step starts from, which belongs to the moving line, or the latest event if that note is the given one.
 * The notes an accompaniment figure plays above its bass arpeggiate the chord (Kostka, p. 115), so a line that steps is the bass itself moving.
 */
function steppedOnFrom(heard: Heard, note: ObservedNote): number | undefined {
  const isInLineAfter = (later: ObservedNote): boolean => {
    const before = previousInLine(heard, later);
    return (
      before !== undefined &&
      (before.id === note.id ||
        (before.onset > note.onset && isInLineAfter(before)))
    );
  };
  for (const struck of struckAt(heard, heard.eventIndex)) {
    const before = previousInLine(heard, struck);
    if (
      before !== undefined &&
      isStep(before.midi, struck.midi) &&
      isInLineAfter(struck)
    )
      return before.id === note.id ? heard.eventIndex : before.eventIndex;
  }
  return undefined;
}

function opened(heard: Heard, note: ObservedNote): BassHypothesis {
  const name = `${nameOf(note.spelling)}${Math.floor(note.midi / 12) - 1}`;
  return {
    kind: "Bass",
    id: `bass:${heard.eventIndex}:${note.id}`,
    layer: "Voice",
    label: name,
    claim: `The ${name} is the bass from here until another note takes over.`,
    pattern: bass,
    start: heard.eventIndex,
    end: undefined,
    status: "Open",
    fit: 1,
    restsOn: [],
    reasons: [
      { condition: bassConditions.lowest, isMet: true, noteIds: [note.id] },
    ],
    noteId: note.id,
  };
}

/**
 * The note in the bass of a chord hypothesis: the note of the bass reading it stands on,
 * or the observed bass where it begins if it stands on none.
 */
export function bassNoteOf(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  chord: ChordHypothesis,
): ObservedNote | undefined {
  for (const id of chord.restsOn) {
    const reading = hypotheses.get(id);
    if (reading?.kind === "Bass") return noteOf(heard, reading.noteId);
  }
  return bassAt(heard, chord.start);
}
