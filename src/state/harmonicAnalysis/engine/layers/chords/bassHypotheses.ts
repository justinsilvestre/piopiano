/**
 * Bass hypotheses: which note is the bass, the lowest voice of the texture (Kostka, Payne & Almén, p. 21).
 * Wherever the note observed in the bass is not the note of a bass hypothesis already open, it opens one.
 * The notes of another line struck above a bass that rests do not become the bass (see `outerVoices.ts`), so they open none,
 * but where the resting bass's own hand strikes on a beat, the lowest note it strikes opens a rival bass hypothesis as it is struck,
 * and so does a note that goes on by step from a reading of the bass that has stopped sounding.
 * A bass note goes on being the bass through its rests and through the higher notes of its line, which may only fill in the chord (p. 115),
 * until a lower note sounds, the same note is struck again, its line strikes a note on as strong a beat as its own,
 * its hand strikes a note of any line on as strong a beat once it has stopped sounding, since the bass is the texture's lowest part (pp. 115, 134)
 * and the analysis takes the hand for that part, which Kostka does not say,
 * its line moves on by step once it has stopped sounding, which the analysis hears as the bass part carrying a melodic line (p. 134),
 * or it has been silent for as long as the analysis assumes a bass is heard through rests.
 * Which of the rival readings holds is the ranking's to say, from the note's metric placement, duration, and register (p. 134).
 */

import { assumptions } from "#state/harmonicAnalysis/engine/assumptions.ts";
import type {
  BassHypothesis,
  Hypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { struckAt } from "#state/harmonicAnalysis/engine/layers/chords/chordJudge.ts";
import {
  bassAt,
  eventOf,
  type Heard,
  nextInPart,
  noteOf,
  previousInPart,
  soundingAt,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { BEAT_WEIGHT } from "#state/harmonicAnalysis/engine/observations/metricWeight.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  isStep,
  nameOf,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import { ofKinds } from "#state/harmonicAnalysis/engine/revision.ts";
import {
  bass,
  bassConditions,
} from "#state/harmonicAnalysis/patterns/voice.ts";

/**
 * The bass hypotheses the latest event changes or opens. A bass gives way where a lower note sounds, its note is struck again,
 * its line steps on or its hand strikes again on as strong a beat after it has stopped, or it has been silent too long.
 * Where the note observed in the bass is not the note of a bass going on, it opens a bass hypothesis.
 * A bass still going on is a rival to it from there, as the same bass heard on.
 * Where the bass heard through its rest has stopped sounding and its hand strikes on a beat, the lowest note struck opens a bass hypothesis as a rival to it,
 * and a note going on by step from a reading of the bass that has stopped sounding opens one too, where no note sounds below either.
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
    lowest === undefined ? undefined : lowestStruckOverHeldBass(heard, lowest);
  const opening = [
    lowest,
    ...[rival, ...stepsOnFrom(heard, going)].filter(
      (note) => note !== undefined && isLowestSounding(heard, note),
    ),
  ].filter(
    (note): note is ObservedNote => note !== undefined && !isGoingOn(note),
  );
  return [...updated, ...opening.map((note) => opened(heard, note))];
}

/**
 * The lowest of the notes the held bass's hand strikes at the latest event, where the bass has stopped sounding and the event falls on a beat.
 * A bass heard on through its rest is the likelier reading while the notes over it only fill in its chord, but it is a reading, not a fact:
 * Kostka tells the real bass by its metric placement, duration, and register (Kostka, Payne & Almén, p. 134),
 * so a note its own hand strikes on a beat rivals it from the moment it is struck, and the ranking weighs the two by those cues (see `bassCosts.ts`).
 * A note struck between beats belongs to the figure that fills in the chord, creating no inversion (p. 115), unless it carries on a bass line by step.
 */
function lowestStruckOverHeldBass(
  heard: Heard,
  held: ObservedNote,
): ObservedNote | undefined {
  const event = eventOf(heard, heard.eventIndex);
  if (
    event === undefined ||
    held.end > event.onset ||
    event.metricWeight < BEAT_WEIGHT
  )
    return undefined;
  return struckAt(heard, heard.eventIndex)
    .filter((each) => each.hand === held.hand)
    .reduce<ObservedNote | undefined>(
      (lowest, each) =>
        lowest === undefined || each.midi < lowest.midi ? each : lowest,
      undefined,
    );
}

/** Whether no note sounding at the latest event lies below the note, as the bass is the lowest part of the texture (Kostka, Payne & Almén, p. 21). */
function isLowestSounding(heard: Heard, note: ObservedNote): boolean {
  return soundingAt(heard, heard.eventIndex).every(
    (each) => each.midi >= note.midi,
  );
}

/**
 * The notes struck at the latest event that go on by step from the note of a bass going on, once that note has stopped sounding:
 * the bass part carrying a melodic line (Kostka, Payne & Almén, p. 134), which goes on being a reading of the bass wherever its line moves.
 */
function stepsOnFrom(
  heard: Heard,
  going: readonly BassHypothesis[],
): readonly ObservedNote[] {
  const event = eventOf(heard, heard.eventIndex);
  if (event === undefined) return [];
  const noteIds = new Set(going.map((each) => each.noteId));
  return struckAt(heard, heard.eventIndex).filter((note) => {
    const before = previousInPart(heard, note);
    return (
      before !== undefined &&
      noteIds.has(before.id) &&
      before.end <= event.onset &&
      isStep(before.midi, note.midi)
    );
  });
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
  const next = nextInPart(heard, note);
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
    const before = previousInPart(heard, later);
    return (
      before !== undefined &&
      (before.id === note.id ||
        (before.onset > note.onset && isInLineAfter(before)))
    );
  };
  for (const struck of struckAt(heard, heard.eventIndex)) {
    const before = previousInPart(heard, struck);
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
