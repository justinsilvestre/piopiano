/**
 * Bass hypotheses: which note is the bass, the lowest voice of the texture (Kostka, Payne & Almén, p. 21).
 * Wherever the note observed in the bass is not the note of a bass hypothesis already open, it opens one.
 * The notes of another line struck above a bass that rests do not become the bass (see `outerVoices.ts`), so they open none.
 * A bass note goes on being the bass through its rests and through the higher notes of its line, which may only fill in the chord (p. 115),
 * until a lower note sounds, the same note is struck again, its line strikes a note on as strong a beat as its own,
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
  bass,
  bassConditions,
} from "#state/harmonicAnalysis/patterns/voice.ts";

/**
 * The bass hypotheses the latest event changes or opens. A bass gives way where a lower note sounds, its note is struck again,
 * its line steps on after it has stopped, or it has been silent too long.
 * Where the note observed in the bass is not the note of a bass going on, it opens a bass hypothesis.
 * A bass still going on is a rival to it from there, as the same bass heard on.
 */
export function revisedBasses(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
): readonly BassHypothesis[] {
  const going = ofKinds(hypotheses, ["Bass"]).flatMap((each) =>
    each.kind === "Bass" && each.end === undefined ? [each] : [],
  );
  const updated = going.map((each) => updatedBass(heard, each));
  const lowest = bassAt(heard, heard.eventIndex);
  const isGoingOn = updated.some(
    (each) => each.end === undefined && each.noteId === lowest?.id,
  );
  return lowest === undefined || isGoingOn
    ? updated
    : [...updated, opened(heard, lowest)];
}

function updatedBass(heard: Heard, hypothesis: BassHypothesis): BassHypothesis {
  const note = noteOf(heard, hypothesis.noteId);
  if (note === undefined || !isGivenUp(heard, note)) return hypothesis;
  return {
    ...hypothesis,
    end: heard.eventIndex,
    status: hypothesis.status === "Open" ? "Ended" : hypothesis.status,
  };
}

function isGivenUp(heard: Heard, note: ObservedNote): boolean {
  const event = eventOf(heard, heard.eventIndex);
  if (event === undefined || note.eventIndex === heard.eventIndex) return false;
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
  return (
    isLowerSounding ||
    isStruckAgain ||
    isSilentTooLong ||
    isMovedOn ||
    (note.end <= event.onset && isSteppedOnFrom(heard, note))
  );
}

/**
 * Whether a note struck at the latest event continues the given note's line by step.
 * The notes an accompaniment figure plays above its bass arpeggiate the chord (Kostka, p. 115), so a line that steps is the bass itself moving.
 */
function isSteppedOnFrom(heard: Heard, note: ObservedNote): boolean {
  const isInLineAfter = (later: ObservedNote): boolean => {
    const before = previousInLine(heard, later);
    return (
      before !== undefined &&
      (before.id === note.id ||
        (before.onset > note.onset && isInLineAfter(before)))
    );
  };
  return struckAt(heard, heard.eventIndex).some((struck) => {
    const before = previousInLine(heard, struck);
    return (
      before !== undefined &&
      isStep(before.midi, struck.midi) &&
      isInLineAfter(struck)
    );
  });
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
