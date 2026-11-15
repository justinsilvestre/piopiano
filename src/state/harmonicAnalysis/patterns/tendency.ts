/**
 * Tendencies: notes and chords that lead a listener to expect what follows them.
 * Each is a general rule of its source, kept in words, with a check of whether the music met it.
 */

import {
  modulo,
  type PitchClass,
  pitchClassOf,
} from "#state/harmonicAnalysis/observations/pitch.ts";
import { chordEntries } from "#state/harmonicAnalysis/patterns/chord.ts";
import type { GeneralRule } from "#state/harmonicAnalysis/patterns/generalRule.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";
import { burstein, kostka } from "#state/harmonicAnalysis/patterns/pattern.ts";

export const leadingToneRises: GeneralRule = {
  id: "leading-tone-rises",
  statement:
    "The leading tone has a strong tendency to rise by step to the tonic, except in a line falling stepwise from the tonic.",
  citation: kostka(67),
  patternIds: ["key-major", "key-minor"],
  kind: "Succession",
};

export const chordalSeventhFalls: GeneralRule = {
  id: "chordal-seventh-falls",
  statement:
    "The seventh of a seventh chord almost always falls by step, or is repeated, as the chord moves on.",
  citation: kostka(237),
  patternIds: chordEntries
    .filter((entry) => entry.family === "Seventh")
    .map((entry) => entry.id),
  kind: "Succession",
};

export const dominantResolves: GeneralRule = {
  id: "dominant-resolves",
  statement:
    "A dominant chord, above all the dominant seventh, tends to resolve to the tonic.",
  citation: burstein(163),
  patternIds: ["dominant-function"],
  kind: "Succession",
};

export const tendencyRules: readonly GeneralRule[] = [
  leadingToneRises,
  chordalSeventhFalls,
  dominantResolves,
];

/** The pitch class a half step below the key's tonic: the leading tone, raised in a minor key. */
export function leadingToneOf(key: Key): PitchClass {
  return modulo(pitchClassOf(key.tonic) - 1, 12);
}

/**
 * Whether a leading tone, heard between the notes before and after it in its line, leads to the tonic as expected.
 * Undefined where nothing is expected of it: where it falls stepwise from the tonic.
 */
export function isLeadingToneMet(
  key: Key,
  midis: Readonly<{ before: number | undefined; note: number; after: number }>,
): boolean | undefined {
  const fromTonic =
    midis.before !== undefined && midis.before - midis.note === 1;
  if (fromTonic && midis.after < midis.note) return undefined;
  return (
    midis.after - midis.note === 1 &&
    modulo(midis.after, 12) === pitchClassOf(key.tonic)
  );
}

/** Whether a chord's seventh is followed in its line as expected: by a step down, or by itself. */
export function isSeventhMet(midi: number, after: number): boolean {
  return [0, 1, 2].includes(midi - after);
}
