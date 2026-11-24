/**
 * The usual ways of hearing a chord from some of its members, which a chord's opening may go against.
 * Each is a price the chord pays in the ranking, not a bar to opening it, since context decides which chord a few notes belong to
 * and every root competes (Temperley, 2001, pp. 140, 148). Each is set right once the member it concerns is heard.
 *
 * - An incomplete triad almost never leaves out its root (Kostka, Payne & Almén, p. 121; Burstein & Straus, pp. 165–66).
 * - Notes that are all members of one major or minor triad are named as that triad, as stacking them in thirds shows (Kostka, Payne & Almén, pp. 49–50),
 *   so a seventh, ninth or augmented sixth chord heard only from them is the less usual reading.
 * - The member an incomplete triad leaves out is usually its fifth (pp. 82, 121), so the key supplies it. A triad heard without its fifth
 *   whose fifth is outside the scale of the key heard as likeliest is the less usual reading: two notes a minor third apart over the root
 *   belong to a minor or a diminished triad, and only the fifth or the key tells which. Before any key is likeliest, the perfect fifth
 *   of a major or minor triad is taken as heard if any key being heard holds it, and the fifth of a diminished or augmented triad is not.
 * - Leaving out the third gives a hollow sonority that part writing avoids (Burstein & Straus, p. 167). A chord heard without its third
 *   is the less usual reading where its third is outside the scale of every key being heard, and where a note outside it sounds as it begins.
 *   A pedal point beneath the chord (see `isOverPedal`) is not such a note, since the chords above a pedal decorate it (Kostka, Payne & Almén, p. 210).
 * - A six-four chord does not stand in for a root-position triad (Kostka, Payne & Almén, p. 133), so a chord heard without its third over another member
 *   than its root is the less usual reading, and more so over a bass that is not newly placed in the beat, held or struck again from before it,
 *   since a six-four's bass is judged by its metric placement (p. 134), and a bass note repeated across the beat weakens the sense of a change (pp. 172–73).
 *   A chord over a pedal point stands on no inversion, so this does not apply to it.
 * - Over the third degree in the bass of a major key, the chord is almost always I⁶ rather than iii (Kostka, Payne & Almén, p. 101).
 *   - So iii or iii⁷ heard over its root is the less usual reading, where it is iii in every major key being heard and no other degree in any key being heard;
 *     the rule is about the major mode, so a minor key in which the chord is another degree, such as v, leaves it open.
 *     root-position iii is rare in simple diatonic settings (Burstein & Straus, pp. 294–295). No member heard sets this right.
 *     The chord after it does, where its root lies a fifth below, as iii goes to vi after a descending-fifths progression (Kostka, Payne & Almén, p. 101)
 *     and as the mediant mostly appears in sequences (Burstein & Straus, p. 295).
 *   - And the tonic triad of the key heard as likeliest, a major key, heard over its third is the usual reading of that bass even without its root:
 *     for this one bass, p. 101 outweighs the general rule that an incomplete triad almost never leaves out its root (p. 121), so its bass sets that doubt right.
 */
import type { ChordHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  type Heard,
  noteOf,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  type Chord,
  familyOf,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import { isInScale, type Key } from "#state/harmonicAnalysis/patterns/key.ts";
import { numeralOf } from "#state/harmonicAnalysis/patterns/numeral.ts";

const ROOT = 0;
const THIRD = 1;
const FIFTH = 2;

const TONIC = 1;
/** The mediant is the third degree of the scale. */
const MEDIANT = 3;

/** A perfect fifth below a root lies five semitones above it, counted in pitch classes. */
const FIFTH_BELOW = 5;

/** How many pitch classes above a bass outside them make a harmony of their own (Temperley, 2001, p. 161). */
const HARMONY_ABOVE_PEDAL = 3;

/** The keys being heard where a chord opens, the likeliest of them if one is known, and the notes sounding there. */
export type OpeningSetting = Readonly<{
  keys: readonly Key[];
  likeliestKey: Key | undefined;
  sounding: readonly ObservedNote[];
}>;

/** The doubts about a chord heard from the given notes, apart from those that depend on its bass. */
export function doubtsOf(
  chord: Chord,
  notes: readonly ObservedNote[],
  setting: OpeningSetting,
): readonly number[] {
  const { keys, sounding } = setting;
  const heard = new Set(notes.map((note) => note.pitchClass));
  const members = pitchClassesOf(chord);
  const isTriad = familyOf(chord) === "Triad";
  const isThirdless = lacksThird(chord, heard);
  const missing = members.findIndex((each) => !heard.has(each));
  return [
    ...(isTriad && !heard.has(members[ROOT] as number) ? [ROOT] : []),
    ...(!isTriad && missing !== -1 && isWithinMajorOrMinorTriad(heard)
      ? [missing]
      : []),
    ...(isTriad &&
    !heard.has(members[FIFTH] as number) &&
    !isMemberInAScale(chord, FIFTH, keysVouchingForFifth(chord, setting))
      ? [FIFTH]
      : []),
    ...(isThirdless && !isMemberInAScale(chord, THIRD, keys) ? [THIRD] : []),
    ...(isThirdless &&
    sounding.some((note) => !members.includes(note.pitchClass))
      ? [THIRD]
      : []),
  ];
}

/**
 * The doubts about a chord heard without its third over the given bass, or over the lowest of its notes where no bass is known,
 * given whether that bass is newly placed in the beat. A bass that is the chord's third gives it its third.
 */
export function bassDoubtsOf(
  chord: Chord,
  notes: readonly ObservedNote[],
  bass: ObservedNote | undefined,
  isNewBass: boolean,
): readonly number[] {
  const heard = new Set(
    [...notes, ...(bass ? [bass] : [])].map((note) => note.pitchClass),
  );
  if (!lacksThird(chord, heard) || isOverPedal(chord, notes, bass)) return [];
  const lowest =
    bass ??
    notes.reduce<ObservedNote | undefined>(
      (low, note) => (low === undefined || note.midi < low.midi ? note : low),
      undefined,
    );
  if (lowest === undefined || lowest.pitchClass === pitchClassesOf(chord)[0])
    return [];
  return isNewBass ? [THIRD] : [THIRD, THIRD];
}

/**
 * Whether the chord is heard over a pedal point: a bass outside it, beneath at least three of its pitch classes.
 * Three notes outside a chord sounding together are heard as a harmony of their own (Temperley, 2001, p. 161),
 * so they make a chord above the pedal, which the chords above it decorate (Kostka, Payne & Almén, p. 210).
 * Such a chord stands on no inversion (p. 210), so it is no six-four. Fewer notes over a bass outside them are more often part of a chord on that bass.
 */
export function isOverPedal(
  chord: Chord,
  notes: readonly ObservedNote[],
  bass: ObservedNote | undefined,
): boolean {
  const members = pitchClassesOf(chord);
  const heard = new Set(
    notes
      .map((note) => note.pitchClass)
      .filter((pitchClass) => members.includes(pitchClass)),
  );
  return (
    bass !== undefined &&
    !members.includes(bass.pitchClass) &&
    heard.size >= HARMONY_ABOVE_PEDAL
  );
}

/**
 * Whether the chord, heard over its root, is the less usual reading of its bass: iii or iii⁷ in every major key being heard, of which there is at least one,
 * and no other degree in any key being heard, major or minor.
 */
export function isDoubtedInRootPosition(
  chord: Chord,
  keys: readonly Key[],
): boolean {
  const majorKeys = keys.filter((each) => each.mode === "Major");
  return (
    majorKeys.length > 0 &&
    majorKeys.every((each) => isOnDegree(chord, each, MEDIANT)) &&
    !keys.some((each) => isOnOtherDegree(chord, each, MEDIANT))
  );
}

/** Whether the chord, heard over its third, is the usual reading of that bass: the tonic triad of the key heard as likeliest, a major key. */
export function isUsualOverThird(
  chord: Chord,
  likeliestKey: Key | undefined,
): boolean {
  return (
    likeliestKey?.mode === "Major" &&
    familyOf(chord) === "Triad" &&
    isOnDegree(chord, likeliestKey, TONIC)
  );
}

/**
 * How many of the chord's standing doubts the bass sets right: the missing root of the usual chord over its third, where that is its bass,
 * in the key given as likeliest.
 */
export function bassDoubtsSetRight(
  heard: Heard,
  chord: ChordHypothesis,
  likeliestKey: Key | undefined,
  bassPitchClass: number,
): number {
  return isUsualOverThird(chord.chord, likeliestKey) &&
    bassPitchClass === pitchClassesOf(chord.chord)[THIRD] &&
    standingDoubts(heard, chord).includes(ROOT)
    ? 1
    : 0;
}

/** Whether the chord is a diatonic chord of the key on another scale degree than the one given. */
function isOnOtherDegree(chord: Chord, key: Key, degree: number): boolean {
  const numeral = numeralOf(chord, key, ROOT);
  return numeral?.kind === "Diatonic" && numeral.degree !== degree;
}

/** Whether the chord is the diatonic chord on the scale degree of the key. */
function isOnDegree(chord: Chord, key: Key, degree: number): boolean {
  const numeral = numeralOf(chord, key, ROOT);
  return numeral?.kind === "Diatonic" && numeral.degree === degree;
}

/** Whether the chord after one doubted in root position sets that doubt right: its root lies a fifth below. */
export function isRootPositionSetRightBy(chord: Chord, next: Chord): boolean {
  const root = pitchClassesOf(chord)[ROOT] as number;
  return pitchClassesOf(next)[ROOT] === (root + FIFTH_BELOW) % 12;
}

/** The chord's doubts still standing: those whose member is not yet among the notes it has been heard from. */
export function standingDoubts(
  heard: Heard,
  chord: ChordHypothesis,
): readonly number[] {
  if (chord.doubts.length === 0) return chord.doubts;
  const heardPitchClasses = new Set(
    chord.memberIds.map((id) => noteOf(heard, id)?.pitchClass),
  );
  const members = pitchClassesOf(chord.chord);
  return chord.doubts.filter(
    (member) => !heardPitchClasses.has(members[member]),
  );
}

/** The keys whose scales may supply the triad's fifth where it is not heard. */
function keysVouchingForFifth(
  chord: Chord,
  { keys, likeliestKey }: OpeningSetting,
): readonly Key[] {
  if (likeliestKey !== undefined) return [likeliestKey];
  return chord.quality === "Major" || chord.quality === "Minor" ? keys : [];
}

/** Whether the chord is a triad or seventh chord whose third is not among the pitch classes. */
function lacksThird(chord: Chord, heard: ReadonlySet<number>): boolean {
  const family = familyOf(chord);
  return (
    (chord.quality === "Major" ||
      chord.quality === "Minor" ||
      family === "Seventh") &&
    !heard.has(pitchClassesOf(chord)[THIRD] as number)
  );
}

/** Whether the chord's member, counted from the root as 0, belongs to the scale of one of the keys. */
function isMemberInAScale(
  chord: Chord,
  member: number,
  keys: readonly Key[],
): boolean {
  const pitchClass = pitchClassesOf(chord)[member];
  return (
    pitchClass !== undefined && keys.some((key) => isInScale(key, pitchClass))
  );
}

/** Whether the pitch classes are all notes of a single major or minor triad. */
function isWithinMajorOrMinorTriad(pitchClasses: ReadonlySet<number>): boolean {
  return Array.from({ length: 12 }, (_, root) => [
    [root, root + 4, root + 7],
    [root, root + 3, root + 7],
  ])
    .flat()
    .some((triad) => {
      const members = triad.map((each) => each % 12);
      return [...pitchClasses].every((each) => members.includes(each));
    });
}
