/**
 * Lerdahl's basic space, which ranks the pitch classes under a chord in a key from the most stable to the least,
 * and what is worked out from it: the stability of a note and the distance between two chords (Lerdahl & Krumhansl 2007).
 * The levels and amounts are declared as data, so that another basic space can take their place.
 */
import {
  fifthsOf,
  letterIndexOf,
  modulo,
  type PitchClass,
  pitchClassOf,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import {
  type Chord,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import {
  type Key,
  type Mode,
  signatureFifthsOf,
} from "#state/harmonicAnalysis/patterns/key.ts";

/** A chord heard in a key, which is what the basic space is built for. */
export type ChordInKey = Readonly<{ chord: Chord; key: Key }>;

/** Where one level of the basic space takes its pitch classes from: members of the chord, counted from 0 for the root; the key's scale; or all twelve. */
type Level =
  | Readonly<{ kind: "ChordMembers"; members: readonly number[] }>
  | Readonly<{ kind: "Scale" }>
  | Readonly<{ kind: "AllPitchClasses" }>;

/**
 * The basic space of tonal music, from the most stable level down: the root, the root and fifth, the triad, the scale, and all twelve pitch classes
 * (Lerdahl & Krumhansl 2007, Figure 3, p. 331). A pitch class at one level is at every level below it.
 */
export const basicSpace = {
  levels: [
    { kind: "ChordMembers", members: [0] },
    { kind: "ChordMembers", members: [0, 2] },
    { kind: "ChordMembers", members: [0, 1, 2] },
    { kind: "Scale" },
    { kind: "AllPitchClasses" },
  ],
  /** The scale of each mode in half steps above the tonic: the notes of its key signature, so the natural minor scale for a minor key. */
  scales: {
    Major: [0, 2, 4, 5, 7, 9, 11],
    Minor: [0, 2, 3, 5, 7, 8, 10],
  },
} as const satisfies Readonly<{
  levels: readonly Level[];
  scales: Readonly<Record<Mode, readonly number[]>>;
}>;

/**
 * The amounts of the surface tension rule (Lerdahl & Krumhansl 2007, Figure 9, p. 334), which adds to a chord's tension for how its notes sound
 * at the surface of the music.
 */
export const surfaceAmounts = {
  /** The chord's third or fifth in the top voice. */
  topVoiceOnThirdOrFifth: 1,
  /** The chord's third or fifth in the bass. */
  bassOnThirdOrFifth: 2,
  /** Each note outside the chord that is in the scale. */
  noteOutsideChord: 3,
  /** Each note outside the chord and the scale. */
  noteOutsideScale: 4,
  /** The chord's seventh. Farbood (2012, p. 423) reports this value from Lerdahl's *Tonal Pitch Space* (2001); the 2007 paper does not single sevenths out. */
  seventh: 1,
} as const;

/** The tonic triad of the key, heard in the key. */
export function tonicTriadOf(key: Key): ChordInKey {
  return { chord: { root: key.tonic, quality: key.mode }, key };
}

/** The pitch classes at each level of the chord's basic space, from the most stable level down. */
export function levelsOf(
  chordInKey: ChordInKey,
): readonly ReadonlySet<PitchClass>[] {
  const levels: ReadonlySet<PitchClass>[] = [];
  for (const level of basicSpace.levels)
    levels.push(
      new Set([...(levels.at(-1) ?? []), ...pitchClassesAt(level, chordInKey)]),
    );
  return levels;
}

/** How many levels of the chord's basic space hold the pitch class: under a C-major triad in C major, 5 for C down to 1 for C♯. */
export function stabilityOf(
  chordInKey: ChordInKey,
  pitchClass: PitchClass,
): number {
  return levelsOf(chordInKey).filter((level) => level.has(pitchClass)).length;
}

/** Whether the pitch class is at the scale level of the chord's basic space. */
export function isAtScaleLevel(
  chordInKey: ChordInKey,
  pitchClass: PitchClass,
): boolean {
  const scaleLevel = basicSpace.levels.findIndex(
    (level) => level.kind === "Scale",
  );
  return levelsOf(chordInKey)[scaleLevel]?.has(pitchClass) ?? false;
}

/**
 * Lerdahl's distance from one chord to another, δ = i + j + k (Lerdahl & Krumhansl 2007, Figure 4, p. 331): the steps between the keys' signatures
 * on the circle of fifths, the steps between the roots on the circle of fifths, and the pitch classes of the second chord's basic space
 * not at the same level of the first's.
 */
export function chordDistance(from: ChordInKey, to: ChordInKey): number {
  return (
    stepsAround(signatureFifthsOf(from.key) - signatureFifthsOf(to.key), 12) +
    rootSteps(from, to) +
    newPitchClasses(from, to)
  );
}

function pitchClassesAt(
  level: Level,
  { chord, key }: ChordInKey,
): readonly PitchClass[] {
  switch (level.kind) {
    case "ChordMembers": {
      const members = pitchClassesOf(chord);
      return level.members.flatMap((index) => members[index] ?? []);
    }
    case "Scale":
      return basicSpace.scales[key.mode].map((step) =>
        modulo(pitchClassOf(key.tonic) + step, 12),
      );
    case "AllPitchClasses":
      return Array.from({ length: 12 }, (_, pitchClass) => pitchClass);
  }
}

/**
 * The steps between the roots on the circle of fifths. Where both roots are at the scale level of the second chord's space, the circle is the
 * scale's own circle of seven, counted by letter name so that B–F is one step; otherwise it is the circle of all twelve.
 */
function rootSteps(from: ChordInKey, to: ChordInKey): number {
  if (!isAtScaleLevel(to, pitchClassOf(from.chord.root)))
    return stepsAround(fifthsOf(from.chord.root) - fifthsOf(to.chord.root), 12);
  // A fifth up is four letters on, and twice four is one more than seven, so twice a letter's index is its place on the circle.
  const placeOf = (chord: Chord) => letterIndexOf(chord.root) * 2;
  return stepsAround(placeOf(from.chord) - placeOf(to.chord), 7);
}

function newPitchClasses(from: ChordInKey, to: ChordInKey): number {
  const before = levelsOf(from);
  return levelsOf(to).reduce(
    (sum, level, index) =>
      sum + [...level].filter((each) => !before[index]?.has(each)).length,
    0,
  );
}

/** The fewer steps between two places on a circle of the given size, either way round. */
function stepsAround(difference: number, size: number): number {
  const steps = modulo(difference, size);
  return Math.min(steps, size - steps);
}
