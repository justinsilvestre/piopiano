/** Chords: the triads and seventh chords of the catalog, and how to name and recognize them from spelled notes. */
import {
  nameOf,
  type PitchClass,
  pitchClassOf,
  transposed,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import {
  burstein,
  kostka,
  type Pattern,
} from "#state/harmonicAnalysis/patterns/pattern.ts";
import type { Spelling } from "#state/score/notation.ts";

export type Quality =
  | "Major"
  | "Minor"
  | "Diminished"
  | "Augmented"
  | "MajorSeventh"
  | "DominantSeventh"
  | "MinorSeventh"
  | "HalfDiminishedSeventh"
  | "DiminishedSeventh"
  | "DominantNinth"
  | "DominantMinorNinth"
  | "ItalianSixth"
  | "FrenchSixth"
  | "GermanSixth";

/** How a chord is built: a triad, a seventh chord, a seventh chord with a ninth, or an augmented sixth chord, which is not built in thirds. */
export type Family = "Triad" | "Seventh" | "Ninth" | "AugmentedSixth";

/** A chord as a spelled root and a quality. */
export type Chord = Readonly<{ root: Spelling; quality: Quality }>;

/** A chord member as letters and semitones above the root: the root, third, fifth, and seventh. */
type Member = Readonly<{ letters: number; semitones: number }>;

type ChordEntry = Pattern &
  Readonly<{
    quality: Quality;
    family: Family;
    /** The members from the root up; for an augmented sixth chord, from the bass, which stands in for a root. */
    members: readonly Member[];
    symbol: string;
  }>;

const third = (semitones: number): Member => ({ letters: 2, semitones });
const fifth = (semitones: number): Member => ({ letters: 4, semitones });
const seventh = (semitones: number): Member => ({ letters: 6, semitones });
const ninth = (semitones: number): Member => ({ letters: 1, semitones });
const fourth = (semitones: number): Member => ({ letters: 3, semitones });
const sixth = (semitones: number): Member => ({ letters: 5, semitones });
const root: Member = { letters: 0, semitones: 0 };

const triad = (
  quality: Quality,
  name: string,
  symbol: string,
  members: readonly Member[],
  definition: string,
): ChordEntry => ({
  id: `triad-${quality}`,
  quality,
  family: "Triad",
  name,
  symbol,
  members,
  layer: "Harmony",
  definition,
  citation: kostka(38),
  presupposes: [],
});

const seventhChord = (
  quality: Quality,
  name: string,
  symbol: string,
  members: readonly Member[],
  definition: string,
): ChordEntry => ({
  id: `seventh-${quality}`,
  quality,
  family: "Seventh",
  name,
  symbol,
  members,
  layer: "Harmony",
  definition,
  citation: kostka(40),
  presupposes: [],
});

/** The conditions of a chord's definition that the notes in its span must meet, as the analysis checks them. */
export const chordConditions = {
  member: "Its members sound within its span.",
  decorated:
    "Every other note within its span decorates it as an embellishing tone.",
  sounding:
    "One of its members sounds wherever two or more notes outside it are struck together.",
} as const;

export const chordEntries: readonly ChordEntry[] = [
  triad(
    "Major",
    "Major triad",
    "",
    [root, third(4), fifth(7)],
    "A triad whose lower third is major and whose upper third is minor, so that its fifth is perfect.",
  ),
  triad(
    "Minor",
    "Minor triad",
    "m",
    [root, third(3), fifth(7)],
    "A triad whose lower third is minor and whose upper third is major, so that its fifth is perfect.",
  ),
  triad(
    "Diminished",
    "Diminished triad",
    "°",
    [root, third(3), fifth(6)],
    "A triad made of two minor thirds, so that its fifth is diminished.",
  ),
  triad(
    "Augmented",
    "Augmented triad",
    "+",
    [root, third(4), fifth(8)],
    "A triad made of two major thirds, so that its fifth is augmented.",
  ),
  seventhChord(
    "MajorSeventh",
    "Major seventh chord",
    "maj7",
    [root, third(4), fifth(7), seventh(11)],
    "A major triad with a major seventh above its root.",
  ),
  seventhChord(
    "DominantSeventh",
    "Major-minor seventh chord",
    "7",
    [root, third(4), fifth(7), seventh(10)],
    "A major triad with a minor seventh above its root. As V⁷ it is called the dominant seventh.",
  ),
  seventhChord(
    "MinorSeventh",
    "Minor seventh chord",
    "m7",
    [root, third(3), fifth(7), seventh(10)],
    "A minor triad with a minor seventh above its root.",
  ),
  seventhChord(
    "HalfDiminishedSeventh",
    "Half-diminished seventh chord",
    "ø7",
    [root, third(3), fifth(6), seventh(10)],
    "A diminished triad with a minor seventh above its root.",
  ),
  seventhChord(
    "DiminishedSeventh",
    "Diminished seventh chord",
    "°7",
    [root, third(3), fifth(6), seventh(9)],
    "A diminished triad with a diminished seventh above its root.",
  ),
];

const ninthChord = (
  quality: Quality,
  name: string,
  symbol: string,
  ninthSemitones: number,
  definition: string,
): ChordEntry => ({
  id: `ninth-${quality}`,
  quality,
  family: "Ninth",
  name,
  symbol,
  members: [root, third(4), fifth(7), seventh(10), ninth(ninthSemitones)],
  layer: "Harmony",
  definition,
  citation: burstein(434),
  presupposes: ["seventh-DominantSeventh"],
});

/** The augmented sixth chords, spelled up from the bass, the lowered sixth degree: its major third, then what each type adds, then the augmented sixth. */
const augmentedSixth = (
  quality: Quality,
  name: string,
  symbol: string,
  added: readonly Member[],
  definition: string,
): ChordEntry => ({
  id: `augmented-sixth-${quality}`,
  quality,
  family: "AugmentedSixth",
  name,
  symbol,
  members: [root, third(4), ...added, sixth(10)],
  layer: "Harmony",
  definition,
  citation: burstein(412),
  presupposes: [],
});

export const otherChordEntries: readonly ChordEntry[] = [
  ninthChord(
    "DominantNinth",
    "Dominant ninth chord",
    "9",
    2,
    "A dominant seventh chord with a major ninth above its root. As V⁹ it is a dominant harmony.",
  ),
  ninthChord(
    "DominantMinorNinth",
    "Dominant minor ninth chord",
    "♭9",
    1,
    "A dominant seventh chord with a minor ninth above its root. As V⁹ it is a dominant harmony.",
  ),
  augmentedSixth(
    "ItalianSixth",
    "Italian augmented sixth chord",
    "It⁺⁶",
    [],
    "The lowered sixth degree in the bass, with the tonic and the raised fourth degree above it, the raised fourth an augmented sixth above the bass.",
  ),
  augmentedSixth(
    "FrenchSixth",
    "French augmented sixth chord",
    "Fr⁺⁶",
    [fourth(6)],
    "The Italian augmented sixth chord with the second degree added.",
  ),
  augmentedSixth(
    "GermanSixth",
    "German augmented sixth chord",
    "Ger⁺⁶",
    [fifth(7)],
    "The Italian augmented sixth chord with the lowered third degree added, a perfect fifth above the bass. In major keys it is occasionally spelled with the raised second degree instead.",
  ),
];

const entriesByQuality = new Map(
  [...chordEntries, ...otherChordEntries]
    .reverse()
    .map((entry) => [entry.quality, entry]),
);

export function entryOf(quality: Quality): ChordEntry {
  return entriesByQuality.get(quality) ?? (chordEntries[0] as ChordEntry);
}

export function isSeventhChord(chord: Chord): boolean {
  return entryOf(chord.quality).family === "Seventh";
}

export function familyOf(chord: Chord): Family {
  return entryOf(chord.quality).family;
}

const spelledMembersByName = new Map<string, readonly Spelling[]>();

/** The chord's notes, from the root up, as spelled pitches. Kept once worked out, since the engine asks for them very often. */
export function spelledMembers(chord: Chord): readonly Spelling[] {
  const name = `${chord.root.letter}${chord.root.alter}${chord.quality}`;
  const known = spelledMembersByName.get(name);
  if (known !== undefined) return known;
  const found = entryOf(chord.quality).members.map((member) =>
    transposed(chord.root, member.letters, member.semitones),
  );
  spelledMembersByName.set(name, found);
  return found;
}

const pitchClassesByChord = new WeakMap<Chord, readonly PitchClass[]>();

/** The chord's pitch classes, from the root up. Kept once worked out, since the engine asks for them very often. */
export function pitchClassesOf(chord: Chord): readonly PitchClass[] {
  const known = pitchClassesByChord.get(chord);
  if (known !== undefined) return known;
  const found = spelledMembers(chord).map(pitchClassOf);
  pitchClassesByChord.set(chord, found);
  return found;
}

/** Which member a pitch class is: 0 for the root, 1 the third, 2 the fifth, 3 the seventh, or undefined if it is not in the chord. */
export function memberIndexOf(
  chord: Chord,
  pitchClass: PitchClass,
): number | undefined {
  const index = pitchClassesOf(chord).indexOf(pitchClass);
  return index < 0 ? undefined : index;
}

/** A short chord symbol, such as "C", "Am", "F♯ø7", or "G/D" when another member is in the bass. */
export function symbolOf(chord: Chord, bass?: Spelling): string {
  const name = `${nameOf(chord.root)}${entryOf(chord.quality).symbol}`;
  return bass === undefined || pitchClassOf(bass) === pitchClassOf(chord.root)
    ? name
    : `${name}/${nameOf(bass)}`;
}

/** The chord in words, such as "C-major triad" or "half-diminished seventh chord on F♯". */
export function wordsFor(chord: Chord): string {
  const root = nameOf(chord.root);
  switch (chord.quality) {
    case "Major":
      return `${root}-major triad`;
    case "Minor":
      return `${root}-minor triad`;
    case "Diminished":
      return `diminished triad on ${root}`;
    case "Augmented":
      return `augmented triad on ${root}`;
    default:
      return `${entryOf(chord.quality).name.toLowerCase()} on ${root}`;
  }
}

/** The chord in words with its article, such as "a C-major triad" or "an F-major triad", by how its first word is said. */
export function wordsWithArticle(chord: Chord): string {
  const words = wordsFor(chord);
  // The letter names A, E, and F begin with a vowel sound, as "augmented" does.
  const startsWithVowelSound = /^([AEF](?![a-z])|[aeiou])/.test(words);
  return `${startsWithVowelSound ? "an" : "a"} ${words}`;
}

const idsByChord = new WeakMap<Chord, string>();

/** The chord's name as a symbol, such as "F♯ø7", which tells it from every other chord. Kept once worked out, since the engine asks for it very often. */
export function chordId(chord: Chord): string {
  const known = idsByChord.get(chord);
  if (known !== undefined) return known;
  const found = `${nameOf(chord.root)}${entryOf(chord.quality).symbol}`;
  idsByChord.set(chord, found);
  return found;
}

const chordsBySpelling = new Map<string, readonly Chord[]>();

/** Every chord of the catalog that has the given spelled note as one of its members. The same chord is always the same object. */
export function chordsContaining(spelling: Spelling): readonly Chord[] {
  const id = `${spelling.letter}${spelling.alter}`;
  const known = chordsBySpelling.get(id);
  if (known !== undefined) return known;
  const found = [...chordEntries, ...otherChordEntries]
    .flatMap((entry) =>
      entry.members.map((member) =>
        canonical({
          root: transposed(spelling, -member.letters, -member.semitones),
          quality: entry.quality,
        }),
      ),
    )
    .filter((chord) => Math.abs(chord.root.alter) <= 1);
  chordsBySpelling.set(id, found);
  return found;
}

const canonicalChords = new Map<string, Chord>();

function canonical(chord: Chord): Chord {
  const id = `${chord.root.letter}${chord.root.alter}${chord.quality}`;
  const known = canonicalChords.get(id);
  if (known !== undefined) return known;
  canonicalChords.set(id, chord);
  return chord;
}

/** How much of the chord has been heard: the share of its members among the pitch classes sounding in its span. */
export function chordFit(chord: Chord, heard: ReadonlySet<PitchClass>): number {
  const members = pitchClassesOf(chord);
  return members.filter((member) => heard.has(member)).length / members.length;
}
