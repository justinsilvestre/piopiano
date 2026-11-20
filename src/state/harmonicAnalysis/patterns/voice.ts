/**
 * The voices of a texture: the melodic lines formed as each note of one chord moves to a note of the next.
 * The bass is the lowest, which goes on through its rests and through the notes that fill in the chord above it; the melody is the highest;
 * and the inner voices lie between.
 */
import {
  burstein,
  kostka,
  type Pattern,
} from "#state/harmonicAnalysis/patterns/pattern.ts";

export const bass: Pattern = {
  id: "bass",
  name: "Bass",
  layer: "Voice",
  definition:
    "The bass is the lowest voice of the texture. In keyboard music, other notes the left hand plays above it may only fill in the chord, as an inner voice, without becoming the bass.",
  citation: kostka(115),
  presupposes: [],
};

export const bassConditions = {
  lowest: "No note lower than it sounds.",
} as const;

export const melody: Pattern = {
  id: "melody",
  name: "Melody",
  layer: "Voice",
  definition:
    "The voices of a texture are the melodic lines formed as each note of one chord moves to a note of the next. The melody is the highest of them.",
  citation: burstein(98),
  presupposes: [],
};

export const innerVoice: Pattern = {
  id: "inner-voice",
  name: "Inner voice",
  layer: "Voice",
  definition:
    "An inner voice lies between the melody and the bass. In keyboard music, the notes an accompaniment figure plays above the bass are inner voices filling in the chord.",
  citation: kostka(115),
  presupposes: [],
};
