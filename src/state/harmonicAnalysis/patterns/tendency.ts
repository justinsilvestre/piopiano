/**
 * Tendencies: notes and chords that lead a listener to expect what follows them.
 * Each is a general rule of its source, kept in words, with the expectation it raises: what would meet it, and whether what followed did.
 */

import {
  modulo,
  type PitchClass,
  pitchClassOf,
  transposed,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import {
  type Chord,
  chordEntries,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import type { GeneralRule } from "#state/harmonicAnalysis/patterns/generalRule.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";
import {
  appliedTarget,
  numeralOf,
} from "#state/harmonicAnalysis/patterns/numeral.ts";
import { kostka } from "#state/harmonicAnalysis/patterns/pattern.ts";

export const leadingToneRises: GeneralRule = {
  id: "leading-tone-rises",
  statement:
    "The leading tone has a strong tendency to rise by step to the tonic, except in a line falling stepwise from the tonic.",
  citation: kostka(67),
  patternIds: ["key-major", "key-minor"],
  kind: "Succession",
  strength: "Usually",
};

export const outerLeadingToneRises: GeneralRule = {
  id: "outer-leading-tone-rises",
  statement:
    "The leading tone of a dominant chord almost always rises by step to the tonic when it is in the highest or the lowest voice.",
  citation: kostka(220),
  patternIds: ["dominant-function"],
  kind: "Succession",
  strength: "AlmostAlways",
};

export const chordalSeventhFalls: GeneralRule = {
  id: "chordal-seventh-falls",
  statement:
    "The seventh of a seventh chord almost always falls by step, or is repeated, as the chord moves on.",
  citation: kostka(254),
  patternIds: chordEntries
    .filter((entry) => entry.family === "Seventh")
    .map((entry) => entry.id),
  kind: "Succession",
  strength: "AlmostAlways",
};

export const dominantResolves: GeneralRule = {
  id: "dominant-resolves",
  statement:
    "A dominant chord tends to be followed by the tonic chord, or sometimes by the chord on the sixth degree of the scale in its place.",
  citation: kostka(106),
  patternIds: ["dominant-function"],
  kind: "Succession",
  strength: "Usually",
};

export const tendencyRules: readonly GeneralRule[] = [
  leadingToneRises,
  outerLeadingToneRises,
  chordalSeventhFalls,
  dominantResolves,
];

/**
 * What a tendency leads a listener to expect of what follows a note in its line, or a chord.
 * `Next` is a MIDI note number for a note, and a chord for a chord.
 */
export type Tendency<Next> = Readonly<{
  rule: GeneralRule;
  /** What would meet the expectation, most expected first, as far as it can be named before it is heard. */
  projected: readonly Next[];
  /** Whether what followed met the expectation, or undefined where what followed releases it from the expectation. */
  isMetBy: (next: Next) => boolean | undefined;
}>;

/** The pitch class a half step below the key's tonic: the leading tone, raised in a minor key. */
export function leadingToneOf(key: Key): PitchClass {
  return modulo(pitchClassOf(key.tonic) - 1, 12);
}

/**
 * What a note in the key's leading tone, heard after the note before it in its line, leads a listener to expect: the tonic a half step above.
 * A line falling stepwise from the tonic through the leading tone releases it. Undefined for any other note.
 */
export function leadingToneExpectation(
  key: Key,
  line: Readonly<{ before: number | undefined; note: number }>,
): Tendency<number> | undefined {
  const { before, note } = line;
  if (modulo(note, 12) !== leadingToneOf(key)) return undefined;
  const isFromTonic = before !== undefined && before - note === 1;
  return {
    rule: leadingToneRises,
    projected: [note + 1],
    isMetBy: (after) =>
      isFromTonic && after < note ? undefined : after - note === 1,
  };
}

/** What a chord's seventh leads a listener to expect of the next note in its line: a step down, or the same note again. */
export function seventhExpectation(midi: number): Tendency<number> {
  return {
    rule: chordalSeventhFalls,
    projected: [midi - 1, midi - 2],
    isMetBy: (after) => [0, 1, 2].includes(midi - after),
  };
}

/**
 * What a dominant chord leads a listener to expect of the next chord, heard in the key: V or V⁷ leads to the tonic triad,
 * and an applied dominant to the triad it is applied to (Kostka, Payne & Almén, p. 256). Any chord on the expected root meets it.
 * Undefined for a chord that is neither, even a major triad that lies a fifth above the chord that follows it.
 */
export function dominantExpectation(
  chord: Chord,
  key: Key,
): Tendency<Chord> | undefined {
  if (chord.quality !== "Major" && chord.quality !== "DominantSeventh")
    return undefined;
  const goal = goalOfDominant(chord, key);
  if (goal === undefined) return undefined;
  const root = pitchClassOf(goal.root);
  return {
    rule: dominantResolves,
    projected: [goal],
    isMetBy: (next) => pitchClassOf(next.root) === root,
  };
}

function goalOfDominant(chord: Chord, key: Key): Chord | undefined {
  const numeral = numeralOf(chord, key, 0);
  if (numeral?.kind === "Diatonic" && numeral.degree === 5)
    return { root: key.tonic, quality: key.mode };
  return numeral?.kind === "Applied" ? appliedTarget(chord, key) : undefined;
}

/** The triad on the sixth degree of the key's scale, which sometimes follows the dominant in the tonic's place. */
export function submediantOf(key: Key): Chord {
  const isMajor = key.mode === "Major";
  return {
    root: transposed(key.tonic, 5, isMajor ? 9 : 8),
    quality: isMajor ? "Minor" : "Major",
  };
}
