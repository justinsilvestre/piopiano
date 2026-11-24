/** The words for notes and chord members in the report of the places where the engine's bass is not the experts'. */

import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  nameOf,
  pitchClassOf,
  transposed,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import {
  type Chord,
  spelledMembers,
} from "#state/harmonicAnalysis/patterns/chord.ts";

export const NO_MEMBER = "no chord member";

/** What the experts have in the bass: the note's name, and its pitch class where the engine's chord has that member. */
export type ExpertBass = Readonly<{
  name: string;
  pitchClass: number | undefined;
}>;

const MEMBER_NAMES = ["the root", "the third", "the fifth", "the seventh"];

const MINOR_SEVENTH = { letters: 6, semitones: 10 } as const;

/** The member of the chord in the bass in words, such as "the root, C", or "no chord member" where the chord has none there. */
export function engineMemberWords(
  chord: Chord,
  member: number | undefined,
): string {
  const spelled =
    member === undefined ? undefined : spelledMembers(chord)[member];
  return spelled === undefined
    ? NO_MEMBER
    : `${MEMBER_NAMES[member ?? 0]}, ${nameOf(spelled)}`;
}

/**
 * The note the experts have in the bass, as the member of the engine's chord at the experts' index.
 * Where the chord lacks that member, as for a seventh the engine's triad does not have, it is named as a minor seventh above the root.
 */
export function expertBassOf(
  chord: Chord,
  member: number,
): ExpertBass | undefined {
  const spelled = spelledMembers(chord)[member];
  if (spelled !== undefined)
    return { name: nameOf(spelled), pitchClass: pitchClassOf(spelled) };
  return member === 3
    ? {
        name: nameOf(
          transposed(
            chord.root,
            MINOR_SEVENTH.letters,
            MINOR_SEVENTH.semitones,
          ),
        ),
        pitchClass: undefined,
      }
    : undefined;
}

/** The note's name with its octave, middle C being C4. */
export function noteNameWithOctave({
  midi,
  spelling,
}: Pick<ObservedNote, "midi" | "spelling">): string {
  return `${nameOf(spelling)}${Math.floor(midi / 12) - 1}`;
}
