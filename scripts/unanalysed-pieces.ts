/**
 * The pieces of the library that the checks needing no expert's analysis run on, each with its kind.
 * No expert's analysis of them is used, and none of them is a piece of the benchmark's reference set or one the engine was developed on.
 * They are chosen from the kinds of music piano learners practise, short enough that the whole spread is analysed in a few minutes.
 * `measures` keeps only that many measures from the start of a longer piece.
 */

export type UnanalysedKind =
  | "Minuets"
  | "Sonatina movements"
  | "Character pieces"
  | "Romantic pieces"
  | "Counterpoint";

/** A piece by its id in `public/built-in/manifest.json`. */
export type UnanalysedPiece = Readonly<{
  id: string;
  kind: UnanalysedKind;
  measures?: number;
}>;

export const UNANALYSED_PIECES: readonly UnanalysedPiece[] = [
  { id: "mozart-minuet-in-f-k2", kind: "Minuets" },
  { id: "bach-minuet-in-g-minor-anh-115", kind: "Minuets" },
  { id: "haydn-minuet-in-a-hob-ix-8-6", kind: "Minuets" },
  { id: "beethoven-sonatina-in-g-anh5", kind: "Sonatina movements" },
  { id: "diabelli-sonatina-op168-1-allegro", kind: "Sonatina movements" },
  { id: "kuhlau-sonatina-op20-1-allegro", kind: "Sonatina movements" },
  { id: "schumann-op68-10-happy-farmer", kind: "Character pieces" },
  { id: "schumann-op68-16-first-loss", kind: "Character pieces" },
  { id: "burgmuller-op100-02-arabesque", kind: "Character pieces" },
  { id: "tchaikovsky-op39-16-old-french-song", kind: "Character pieces" },
  { id: "chopin-prelude-op28-7", kind: "Romantic pieces" },
  { id: "chopin-mazurka-op30-1", kind: "Romantic pieces" },
  { id: "grieg-op12-01-arietta", kind: "Romantic pieces" },
  { id: "mendelssohn-op19-6", kind: "Romantic pieces" },
  { id: "bach-invention-1-bwv-772", kind: "Counterpoint" },
];
