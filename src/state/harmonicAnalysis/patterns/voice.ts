/**
 * The bass: the lowest voice of a texture, which goes on through its rests and through the notes that fill in the chord above it.
 */
import {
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
