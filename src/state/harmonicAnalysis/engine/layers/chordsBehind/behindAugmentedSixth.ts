/**
 * The augmented sixth chord of a measure's broken figure: where the note sounding in the bass as a measure begins has, struck above it within the measure,
 * the note an augmented sixth above it, the augmented sixth chord on that bass is offered behind the chord the ranking prefers as the measure begins (see `chordsBehind.ts`),
 * and goes on behind the chords it prefers next over the stretch of the measure the chord holds.
 * An augmented sixth chord is built from intervals above its bass, not from thirds above a root (Burstein & Straus, p. 410),
 * and what tells it is the augmented sixth between the minor sixth degree in the bass and the raised fourth degree above it (Kostka, Payne & Almén, p. 382).
 * In two parts that interval alone is the chord (p. 383), so the bass and its augmented sixth are enough.
 * In a keyboard figure the note the figure rises from is the measure's primary bass, and the left hand's other notes fill in the chord as inner voices (p. 115),
 * so the bass is heard under the figure after it has stopped sounding, and the figure's notes are heard together (Burstein & Straus, p. 125).
 * A bass from the measure before that has stopped by the time the measure begins is not the measure's own.
 * The chord is the Italian one, of the bass, the major third and the augmented sixth above it, or the French or German one, which add the augmented fourth or the perfect fifth (Kostka, Payne & Almén, pp. 383–386):
 * whichever holds the longer stretch of the measure, and the one with fewer notes where they hold as long.
 * The stretch a chord holds runs from the measure's first event up to the measure's end, a note struck below the bass, or a note outside the chord that no step soon follows.
 * Taking the measure as the span of a figure is a choice of the analysis, after p. 115, and so is ending the chord at a note below its bass.
 * The resolution of the augmented sixth outward to the dominant (p. 382) is not asked for.
 */
import type { BehindRule } from "#state/harmonicAnalysis/engine/layers/chordsBehind/chordsBehind.ts";
import { membersWithin } from "#state/harmonicAnalysis/engine/layers/chordsBehind/leaderBeats.ts";
import { isPossibleOrnament } from "#state/harmonicAnalysis/engine/layers/embellishments/possibleOrnament.ts";
import {
  bassAt,
  type Heard,
  nextInLine,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { firstNoteAt } from "#state/harmonicAnalysis/engine/observations/heardBetween.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  nameOf,
  transposed,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import {
  type Chord,
  chordId,
  pitchClassesOf,
  type Quality,
} from "#state/harmonicAnalysis/patterns/chord.ts";

export const behindAugmentedSixth: BehindRule = {
  name: "augmentedSixth",
  offerOf: (heard, leader) => {
    const offers = new Map<string, Readonly<{ chord: Chord; start: number }>>();
    for (const start of measureStartsWithin(heard, leader)) {
      const chord = chordOfFigure(heard, start);
      if (
        chord !== undefined &&
        chordId(chord) !== chordId(leader.chord) &&
        !offers.has(chordId(chord))
      )
        offers.set(chordId(chord), { chord, start });
    }
    return [...offers.values()].map(({ chord, start }) => ({
      chord,
      start,
      reason: {
        condition:
          "The note in the bass as the measure begins has the note an augmented sixth above it struck within the measure, and the measure's other notes belong to this chord or move on by step.",
        isMet: true,
        noteIds: membersWithin(heard, chord, {
          start,
          end: stretchEnd(heard, start, chord),
        }),
      },
    }));
  },
  endsOnItsOwn: true,
  endOf: (heard, _leader, chord, start) => stretchEnd(heard, start, chord),
  membersOf: (heard, companion, end) =>
    membersWithin(heard, companion.chord, { start: companion.start, end }),
};

/** The events heard so far within the leader's span that begin a measure. */
function measureStartsWithin(
  heard: Heard,
  leader: Readonly<{ start: number; end?: number }>,
): readonly number[] {
  const last = Math.min(leader.end ?? Infinity, heard.eventIndex + 1);
  const starts: number[] = [];
  for (let event = leader.start; event < last; event++)
    if (isMeasureStart(heard, event)) starts.push(event);
  return starts;
}

function isMeasureStart(heard: Heard, event: number): boolean {
  return (
    event === 0 ||
    heard.events[event]?.measureStart !== heard.events[event - 1]?.measureStart
  );
}

/**
 * The augmented sixth chord on the bass sounding as the measure begins that holds the longest stretch of the measure, where the note an augmented sixth above that bass is struck within it.
 * Where the Italian chord, with fewest notes, holds as long as another, it is the Italian, and then the French.
 * A note outside a chord that may still turn out to be an ornament does not yet cut its stretch short here.
 */
function chordOfFigure(heard: Heard, first: number): Chord | undefined {
  const bass = bassAt(heard, first);
  if (bass === undefined || bass.end <= (heard.events[first]?.onset ?? 0))
    return undefined;
  const sixth = nameOf(transposed(bass.spelling, 5, 10));
  let found: Readonly<{ chord: Chord; end: number }> | undefined;
  for (const quality of QUALITIES) {
    const chord = { root: bass.spelling, quality };
    const end = stretchEnd(heard, first, chord, isUndecided) ?? Infinity;
    const holdsSixth = notesOfMeasure(heard, first).some(
      (note) =>
        note.eventIndex < end &&
        note.midi > bass.midi &&
        nameOf(note.spelling) === sixth,
    );
    if (holdsSixth && end > (found?.end ?? -Infinity)) found = { chord, end };
  }
  return found?.chord;
}

/** Whether no note has followed the note in its line yet, and a beat has not passed since it began: it may still turn out to be an ornament. */
function isUndecided(heard: Heard, note: ObservedNote): boolean {
  const beat = heard.events[note.eventIndex]?.beatLength ?? 0;
  return (
    nextInLine(heard, note) === undefined && heard.time - note.onset < beat
  );
}

const QUALITIES: readonly Quality[] = [
  "ItalianSixth",
  "FrenchSixth",
  "GermanSixth",
];

/**
 * Where the chord stops holding over the measure that begins at the event given, once heard: the next measure,
 * or the first event that strikes a note below the measure's bass, or a note outside the chord that no step soon follows, unless it is one of the notes to pass over.
 */
function stretchEnd(
  heard: Heard,
  first: number,
  chord: Chord,
  isPassedOver: (heard: Heard, note: ObservedNote) => boolean = () => false,
): number | undefined {
  const bass = bassAt(heard, first);
  const members = pitchClassesOf(chord);
  const outside = notesOfMeasure(heard, first).find(
    (note) =>
      (bass !== undefined && note.midi < bass.midi) ||
      (!members.includes(note.pitchClass) &&
        !isPossibleOrnament(heard, note) &&
        !isPassedOver(heard, note)),
  );
  if (outside !== undefined) return outside.eventIndex;
  for (let event = first + 1; event <= heard.eventIndex; event++)
    if (isMeasureStart(heard, event)) return event;
  return undefined;
}

/** The notes struck in the measure that begins at the event given, heard so far. */
function notesOfMeasure(heard: Heard, first: number): readonly ObservedNote[] {
  const measureStart = heard.events[first]?.measureStart;
  const found: ObservedNote[] = [];
  for (
    let index = firstNoteAt(heard.notes, first);
    index < heard.notes.length;
    index++
  ) {
    const note = heard.notes[index] as ObservedNote;
    if (heard.events[note.eventIndex]?.measureStart !== measureStart) break;
    found.push(note);
  }
  return found;
}
