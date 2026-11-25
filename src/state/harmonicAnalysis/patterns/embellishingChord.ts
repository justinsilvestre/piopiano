/** Embellishing chords: chords that decorate a harmony the way an embellishing tone decorates a note, named by the motion of their bass. */
import { isStep } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import type { Chord } from "#state/harmonicAnalysis/patterns/chord.ts";
import type { Numeral } from "#state/harmonicAnalysis/patterns/numeral.ts";
import {
  burstein,
  caplin,
  kostka,
  type Pattern,
} from "#state/harmonicAnalysis/patterns/pattern.ts";

/** How a chord embellishes or colors the harmony around it; a Picardy third raises the third of a minor tonic. */
export type ChordRole =
  | "Passing"
  | "Neighbor"
  | "Cadential"
  | "Pedal"
  | "Picardy";

export const passingChord: Pattern = {
  id: "passing-chord",
  name: "Passing chord",
  layer: "Function",
  definition:
    "A sonority formed by a passing tone in the bass, perhaps with embellishing tones in the upper voices: its bass passes by step, in one direction, from the bass of the chord before it to the bass of the chord after it.",
  citation: burstein(330),
  presupposes: ["passing-tone"],
};

export const neighborChord: Pattern = {
  id: "neighbor-chord",
  name: "Neighbor chord",
  layer: "Function",
  definition:
    "A sonority formed by a neighbor tone in the bass, perhaps with embellishing tones in the upper voices: its bass leaves the bass of the chord before it by step and returns to it in the chord after it. Burstein's glossary also counts neighbor tones in the upper voices over a bass that stays put.",
  citation: burstein(330),
  presupposes: ["neighbor-tone"],
};

export const passingSixFour: Pattern = {
  id: "passing-six-four",
  name: "Passing six-four",
  layer: "Function",
  definition: "A triad in second inversion whose bass is a passing tone.",
  citation: burstein(324),
  presupposes: ["passing-chord"],
};

export const pedalSixFour: Pattern = {
  id: "pedal-six-four",
  name: "Pedal six-four",
  layer: "Function",
  definition:
    "A triad in second inversion over the sustained bass of a root-position chord, its upper notes embellishing tones; a root-position chord on the same bass note comes both before and after it.",
  citation: burstein(321),
  variants: [
    {
      text: "Kostka says the chords on each side are usually, not always, on the same bass note.",
      citation: kostka(140),
    },
  ],
  presupposes: ["neighbor-tone"],
};

export const passingDominantChord: Pattern = {
  id: "passing-dominant-chord",
  name: "Passing dominant chord",
  layer: "Function",
  definition:
    "V⁴₃ or vii°⁶ between I and I⁶, whose bass passes by step from the bass of one to the bass of the other, so that it embellishes the tonic harmony.",
  citation: burstein(199),
  presupposes: ["passing-chord", "dominant-function", "tonic-function"],
};

export const neighborDominantChord: Pattern = {
  id: "neighbor-dominant-chord",
  name: "Neighbor dominant chord",
  layer: "Function",
  definition:
    "V⁴₃ or vii°⁶ between two I chords, whose bass leaves the tonic by step and returns to it, so that it embellishes the tonic harmony.",
  citation: burstein(200),
  presupposes: ["neighbor-chord", "dominant-function", "tonic-function"],
};

export const cadentialSixFour: Pattern = {
  id: "cadential-six-four",
  name: "Cadential six-four",
  layer: "Function",
  definition:
    "The notes of the tonic triad over the fifth degree in the bass, whose sixth and fourth above the bass are accented embellishing tones that resolve down by step to the third and fifth of V in root position. It embellishes V, so it is a dominant harmony, not a tonic one, and its sixth and fourth are metrically accented.",
  citation: burstein(224),
  variants: [
    {
      text: "Kostka writes it as I⁶₄ delaying V, while hearing the two together as dominant harmony. It falls on a stronger beat than the V or a stronger part of the beat, though in triple meter, with V on the third beat, it often falls on the weak second beat; its voices usually, not always, move by step.",
      citation: kostka(135),
    },
  ],
  presupposes: ["dominant-function", "suspension"],
};

export const heldHarmony: Pattern = {
  id: "held-harmony",
  name: "Held harmony",
  layer: "Harmony",
  definition:
    "The harmony beneath passing and neighbor chords: where such chords lie between two chords of one harmony, an analysis may name only that harmony across the passage, as it may name every chord, depending on the level of detail wanted.",
  citation: burstein(331),
  variants: [
    {
      text: "Kostka calls expanding the domain of a chord through subsidiary chords prolongation, as when a weak V⁶₅ prolongs the tonic up to the root-position V of a larger I–V progression.",
      citation: kostka(99),
    },
    {
      text: "Caplin sets a prolongation, which sustains one harmony through subordinate ones, apart from a cadential progression, whose pre-dominant and root-position dominant are harmonies of their own.",
      citation: caplin(22),
    },
  ],
  presupposes: ["passing-chord", "neighbor-chord"],
};

export const embellishingChordPatterns: readonly Pattern[] = [
  passingChord,
  neighborChord,
  passingSixFour,
  pedalSixFour,
  passingDominantChord,
  neighborDominantChord,
  cadentialSixFour,
  heldHarmony,
];

export const embellishingChordConditions = {
  chords:
    "V⁴₃ or vii°⁶ lies between tonic triads of the same key, each in root position or first inversion.",
  passingBass: "Its bass passes by step between theirs, in one direction.",
  neighborBass: "Its bass leaves theirs by step and returns to it.",
  between:
    "A chord ends or goes on where it begins, and another begins where it ends.",
  pedalBass:
    "It is in second inversion over the same bass note as root-position chords before and after it.",
  sixFour:
    "The notes of the tonic triad sound over the fifth degree in the bass.",
  sixFourResolves:
    "V or V⁷ in root position follows over the same bass, taking the sixth and fourth down by step.",
  held: "From it, the bass of each chord moves only by step or stays, up to its harmony again or to a dominant in root position a fifth above it, or to a pre-dominant that leads on to that dominant.",
  sixFourAccented:
    "It is metrically accented, falling on a stronger beat than the V it resolves to.",
} as const;

/** Whether the chord with the numeral is V⁴₃ or vii°⁶, the dominant chords with the second degree in the bass. */
export function isDominantOverSecondDegree(
  chord: Chord,
  numeral: Numeral,
  bassMember: number,
): boolean {
  if (numeral.kind !== "Diatonic") return false;
  return numeral.degree === 5
    ? chord.quality === "DominantSeventh" && bassMember === 2
    : numeral.degree === 7 &&
        chord.quality === "Diminished" &&
        bassMember === 1;
}

/** Whether the chord with the numeral is the tonic triad in second inversion, the sonority of a cadential six-four. */
export function isTonicSixFour(
  chord: Chord,
  numeral: Numeral,
  bassMember: number,
): boolean {
  return (
    numeral.kind === "Diatonic" &&
    numeral.degree === 1 &&
    (chord.quality === "Major" || chord.quality === "Minor") &&
    bassMember === 2
  );
}

/** Whether the chord with the numeral is V or V⁷ in root position, which a cadential six-four resolves to. */
export function isRootPositionDominant(
  chord: Chord,
  numeral: Numeral,
  bassMember: number,
): boolean {
  return (
    numeral.kind === "Diatonic" &&
    numeral.degree === 5 &&
    (chord.quality === "Major" || chord.quality === "DominantSeventh") &&
    bassMember === 0
  );
}

/** The role the bass gives a chord between two others, from the MIDI pitches of the three basses, if it gives one. */
export function roleOfBass(
  beforeMidi: number,
  midi: number,
  afterMidi: number,
): "Passing" | "Neighbor" | undefined {
  if (!isStep(beforeMidi, midi) || !isStep(midi, afterMidi)) return undefined;
  if (afterMidi === beforeMidi) return "Neighbor";
  const isOnward = Math.sign(afterMidi - midi) === Math.sign(midi - beforeMidi);
  return isOnward ? "Passing" : undefined;
}
