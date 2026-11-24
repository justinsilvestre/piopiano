/**
 * Whether what the analysis hears matches an expert's key or chord, judged by pitch classes rather than spelling.
 * A cadential six-four counts as the same chord whether it is read as a tonic six-four or as the dominant, as in the experts' comparison.
 */

import type {
  ChordHypothesis,
  HeldChordHypothesis,
  PedalHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  inversionStretchesOf,
  memberInBassAt,
} from "#state/harmonicAnalysis/engine/layers/chords/bassUnder.ts";
import { pitchClassOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import type { Chord, Quality } from "#state/harmonicAnalysis/patterns/chord.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";
import type {
  ExpertChord,
  TriadQuality,
} from "../references/chord-of-numeral.ts";
import type { ExpertLabel } from "../references/read-roman-text.ts";

export const TRIAD_OF: Readonly<Record<Quality, TriadQuality>> = {
  Major: "Major",
  Minor: "Minor",
  Diminished: "Diminished",
  Augmented: "Augmented",
  MajorSeventh: "Major",
  DominantSeventh: "Major",
  MinorSeventh: "Minor",
  HalfDiminishedSeventh: "Diminished",
  DiminishedSeventh: "Diminished",
  DominantNinth: "Major",
  DominantMinorNinth: "Major",
  ItalianSixth: "ItalianSixth",
  FrenchSixth: "FrenchSixth",
  GermanSixth: "GermanSixth",
};

export function isSameKey(heard: Key | undefined, expert: Key): boolean {
  return (
    heard !== undefined &&
    heard.mode === expert.mode &&
    pitchClassOf(heard.tonic) === pitchClassOf(expert.tonic)
  );
}

export function isSameRoot(
  heard: Chord | undefined,
  expert: ExpertChord | undefined,
): boolean {
  return (
    heard !== undefined &&
    expert !== undefined &&
    pitchClassOf(heard.root) === pitchClassOf(expert.root)
  );
}

/** Whether the chords have the same root and triad quality, counting a seventh chord as agreeing with the triad it is built on. */
export function isSameTriad(
  heard: Chord | undefined,
  expert: ExpertChord | undefined,
): boolean {
  return (
    heard !== undefined &&
    isSameRoot(heard, expert) &&
    TRIAD_OF[heard.quality] === expert?.quality
  );
}

/**
 * Whether the heard chord, with the chord member in its bass, is the expert's chord: the same root and triad quality,
 * or the two readings of a cadential six-four, a tonic six-four heard where the expert writes the dominant or the other way round.
 */
export function readsChordAs(
  heard: Chord | undefined,
  heardBass: number | undefined,
  expert: Pick<ExpertLabel, "key" | "chord">,
): boolean {
  if (heard === undefined || expert.chord === undefined) return false;
  if (isSameTriad(heard, expert.chord)) return true;
  const tonic = pitchClassOf(expert.key.tonic);
  const dominant = (tonic + 7) % 12;
  const heardRoot = pitchClassOf(heard.root);
  const expertRoot = pitchClassOf(expert.chord.root);
  const isExpertSixFour =
    expert.chord.inversion === 2 &&
    expert.chord.hasSeventh === false &&
    expertRoot === tonic;
  const isHeardSixFour =
    heardBass === 2 &&
    (heard.quality === "Major" || heard.quality === "Minor") &&
    heardRoot === tonic;
  return (
    (isExpertSixFour &&
      TRIAD_OF[heard.quality] === "Major" &&
      heardRoot === dominant) ||
    (isHeardSixFour &&
      expert.chord.quality === "Major" &&
      expertRoot === dominant)
  );
}

/**
 * Whether a reading of a chord reads the music as the expert does at the event, with the member its bass gives the chord there.
 * Where no event is given, any member its bass gives the chord within its span counts.
 */
export function readsChordReadingAs(
  hypothesis: ChordHypothesis | HeldChordHypothesis | PedalHypothesis,
  expert: Pick<ExpertLabel, "key" | "chord">,
  event?: number,
): boolean {
  const members =
    hypothesis.kind === "Pedal"
      ? [0]
      : hypothesis.kind === "HeldChord"
        ? [hypothesis.bassMember]
        : event !== undefined
          ? [memberInBassAt(hypothesis, event)]
          : inversionStretchesOf(hypothesis).map((each) => each.member);
  return members.some((member) =>
    readsChordAs(hypothesis.chord, member, expert),
  );
}
