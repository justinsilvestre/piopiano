/**
 * The chord without its dissonance: where the chord the ranking prefers is an augmented triad, a major seventh chord or a ninth chord,
 * and the notes of one of its members are each struck after it begins, on a weaker part of the measure, and closely followed by a note a step away,
 * the chord the other members heard make is offered behind it (see `chordsBehind.ts`), with that member heard as an ornamental dissonance.
 * Temperley's compatibility rule hears the root, the fifth, the third, the minor third and the minor seventh as chord tones,
 * the diminished fifth and the minor ninth only just, and every other relation to the root, such as the augmented fifth, the major seventh and the major ninth, as ornamental (*Cognition*, p. 149).
 * A note may be heard as an ornamental dissonance where it is closely followed by a note a step or half step away, and the more readily where it is metrically weak (HPR 4, pp. 153–154).
 * A chromatic passing tone may fill in the whole step between two notes, as G♯ does between G and A (Kostka, Payne & Almén, p. 187), and heard as a member it makes a major triad an augmented one.
 * The chord offered is the triad or seventh chord on one of the other notes heard that holds them all and not the dissonance, with the fewest members not heard,
 * and of two such chords, the one on the root of the chord preferred. Asking that the step come by the chord's end, and that its root be heard, are choices of the analysis.
 * The 9th of a ninth chord can often be analyzed as a nonchord tone (p. 426), and a ii chord holds three of a V⁹'s five notes (p. 427).
 * A ninth chord's numeral names the triad it is built on with the 9 added (p. 427), so a chord on the same root over the same triad, such as V⁷ behind V⁹, is no other reading of the notes, and none is offered.
 * The chord offered holds the chord's notes but those of the dissonance, and ends where the chord ends.
 */

import type { ChordHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { BehindRule } from "#state/harmonicAnalysis/engine/layers/chordsBehind/chordsBehind.ts";
import { delayingResolutionOf } from "#state/harmonicAnalysis/engine/layers/embellishments/accentedDissonance.ts";
import {
  type Heard,
  noteOf,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  modulo,
  type PitchClass,
  pitchClassOf,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import {
  type Chord,
  pitchClassesOf,
  type Quality,
} from "#state/harmonicAnalysis/patterns/chord.ts";

/** Times closer than this are the same time. */
const TOLERANCE = 1 / 1024;

/** The chords that hold a member the compatibility rule hears as ornamental or only just a chord tone. */
const DISSONANT: readonly Quality[] = [
  "Augmented",
  "MajorSeventh",
  "DominantNinth",
  "DominantMinorNinth",
];

/** The relations to the root, in semitones, of the augmented fifth, the major seventh, the major ninth and the minor ninth. */
const DISSONANT_RELATIONS: readonly number[] = [8, 11, 2, 1];

/** The chords that may be offered: the triads and seventh chords whose members the compatibility rule hears as chord tones, the diminished seventh as a ninth chord without its root. */
const OFFERED: readonly Quality[] = [
  "Major",
  "Minor",
  "Diminished",
  "DominantSeventh",
  "MinorSeventh",
  "HalfDiminishedSeventh",
  "DiminishedSeventh",
];

export const behindWithoutDissonance: BehindRule = {
  name: "withoutDissonance",
  offerOf: (heard, leader) => {
    const found = withoutDissonanceOf(heard, leader);
    if (found === undefined) return undefined;
    return {
      chord: found.chord,
      reason: {
        condition:
          "The other notes heard make this chord, and the note left out is struck on a weaker part of the measure and closely followed by a note a step away, as an ornamental dissonance is.",
        isMet: true,
        noteIds: found.memberIds,
      },
    };
  },
  endOf: () => undefined,
  membersOf: (heard, companion, end) => {
    const onset = heard.events[companion.start]?.onset ?? heard.time;
    return heard.notes
      .filter(
        (note) =>
          (end === undefined || note.eventIndex < end) &&
          (note.eventIndex >= companion.start ||
            note.end > onset + TOLERANCE) &&
          pitchClassesOf(companion.chord).includes(note.pitchClass),
      )
      .map((note) => note.id);
  },
};

/** The chord the leader's other notes make without one of its members heard as an ornamental dissonance, with those notes, if there is one. */
function withoutDissonanceOf(
  heard: Heard,
  leader: ChordHypothesis,
): Readonly<{ chord: Chord; memberIds: readonly number[] }> | undefined {
  if (!DISSONANT.includes(leader.chord.quality)) return undefined;
  const notes = leader.memberIds.flatMap((id) => noteOf(heard, id) ?? []);
  const pitchClasses = [...new Set(notes.map((note) => note.pitchClass))];
  for (const left of inOrderOfDissonance(leader.chord, pitchClasses)) {
    const others = notes.filter((note) => note.pitchClass !== left);
    if (
      !notes
        .filter((note) => note.pitchClass === left)
        .every((note) => isOrnamental(heard, note, leader))
    )
      continue;
    const chord = chordOf(others, left, leader.chord);
    if (chord !== undefined && !isSameTriad(chord, leader.chord))
      return { chord, memberIds: others.map((note) => note.id) };
  }
  return undefined;
}

/** Whether two chords have the same root and the same triad from it, as a seventh or ninth chord has with the triad it is built on. */
function isSameTriad(chord: Chord, other: Chord): boolean {
  const triadOf = (each: Chord) => pitchClassesOf(each).slice(0, 3).join();
  return triadOf(chord) === triadOf(other);
}

/** The pitch classes heard, those the compatibility rule hears as dissonant against the root first. */
function inOrderOfDissonance(
  chord: Chord,
  pitchClasses: readonly PitchClass[],
): readonly PitchClass[] {
  const root = pitchClassOf(chord.root);
  const isDissonant = (pitchClass: PitchClass) =>
    DISSONANT_RELATIONS.includes(modulo(pitchClass - root, 12));
  return [
    ...pitchClasses.filter(isDissonant),
    ...pitchClasses.filter((each) => !isDissonant(each)),
  ];
}

/**
 * Whether a note of the chord may be heard as an ornamental dissonance: struck after the chord begins, on a weaker part of the measure than its beginning,
 * and closely followed in its voice by a note a step away, by the time the chord ends.
 */
function isOrnamental(
  heard: Heard,
  note: ObservedNote,
  leader: ChordHypothesis,
): boolean {
  const weightOf = (event: number) => heard.events[event]?.metricWeight ?? 0;
  return (
    note.eventIndex > leader.start &&
    weightOf(note.eventIndex) < weightOf(leader.start) &&
    delayingResolutionOf(heard, note, leader.end ?? heard.eventIndex) !==
      undefined
  );
}

/**
 * The triad or seventh chord on one of the notes given that holds all their pitch classes and not the one left out, with the fewest members not heard,
 * and of two such chords, the one on the root given; or none, where two remain.
 */
function chordOf(
  notes: readonly ObservedNote[],
  left: PitchClass,
  { root }: Chord,
): Chord | undefined {
  const heardClasses = new Set(notes.map((note) => note.pitchClass));
  if (heardClasses.size < 2) return undefined;
  const roots = [
    ...new Map(notes.map((note) => [note.pitchClass, note.spelling])).values(),
  ];
  const candidates = roots.flatMap((spelling) =>
    OFFERED.flatMap((quality) => {
      const chord: Chord = { root: spelling, quality };
      const members = pitchClassesOf(chord);
      return members.includes(left) ||
        [...heardClasses].some((each) => !members.includes(each))
        ? []
        : [{ chord, missing: members.length - heardClasses.size }];
    }),
  );
  const fewest = Math.min(...candidates.map((each) => each.missing));
  const best = candidates.filter((each) => each.missing === fewest);
  const onRoot = best.filter(
    (each) => pitchClassOf(each.chord.root) === pitchClassOf(root),
  );
  if (best.length === 1) return best[0]?.chord;
  return onRoot.length === 1 ? onRoot[0]?.chord : undefined;
}
