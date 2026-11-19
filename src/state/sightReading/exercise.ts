/**
 * One sight-reading excerpt. It keeps its own MusicXML so that its history survives a deleted source piece.
 * Measures are written positions in the source piece, counted from 0.
 */

import { z } from "zod";
import { clamp, indexes } from "#core/basics.ts";
import type { Json } from "#core/json.ts";
import { lookup } from "#core/schema.ts";
import type { Posix } from "#core/time.ts";
import type { Hand } from "#state/score/hand.ts";

export type Exercise = Readonly<{
  id: string;
  pieceId: string;
  firstMeasure: number;
  lastMeasure: number;
  adaptations: readonly Adaptation[];
  level: number;
  patternIds: readonly string[];
  tempoBpm: number;
  musicXml: string;
  createdAt: Posix;
}>;

/**
 * How many of the written measures the excerpt leaves out at its start, found by counting the measures of its MusicXML.
 * The excerpt builder leaves out a first measure that is a pickup holding only rests, so this is 0 or 1.
 * An exercise without MusicXML leaves out none.
 */
export function measuresDropped(exercise: Exercise): number {
  const shown = indexes("<measure ", exercise.musicXml).length;
  if (shown === 0) return 0;
  return clamp(0, 1, exercise.lastMeasure - exercise.firstMeasure + 1 - shown);
}

/**
 * A change made to the source music when the excerpt was built.
 * `Transposed` moves the music by the given semitones into the key signature with `targetFifths` sharps (positive) or flats (negative),
 * keeping its mode, which is major when no key stands out in its notes.
 * `OctaveShift` moves one hand's notes by the given number of octaves, up when positive.
 * `ThinnedChords` reduces each chord of three or more notes in one hand to its lowest and highest notes,
 * and `OrnamentsRemoved` takes away ornaments and grace notes, keeping the main notes.
 * `Augmented` doubles every note value and rewrites the meter so that the barlines fall in the same places, as 2/4 becomes 4/4.
 * `TopVoiceOnly` keeps only the highest note at each moment of the right hand.
 */
export type Adaptation =
  | Readonly<{
      kind: "Transposed";
      semitones: number;
      targetFifths: number;
      mode: "Major" | "Minor";
    }>
  | Readonly<{ kind: "OneHand"; value: Hand }>
  | Readonly<{ kind: "OctaveShift"; hand: Hand; octaves: number }>
  | Readonly<{ kind: "ThinnedChords" }>
  | Readonly<{ kind: "OrnamentsRemoved" }>
  | Readonly<{ kind: "Augmented" }>
  | Readonly<{ kind: "TopVoiceOnly" }>;

export function encode(exercise: Exercise): Json {
  return {
    id: exercise.id,
    pieceId: exercise.pieceId,
    firstMeasure: exercise.firstMeasure,
    lastMeasure: exercise.lastMeasure,
    adaptations: exercise.adaptations.map(encodeAdaptation),
    level: exercise.level,
    patternIds: [...exercise.patternIds],
    tempoBpm: exercise.tempoBpm,
    musicXml: exercise.musicXml,
    createdAt: exercise.createdAt,
  };
}

const handSchema = lookup({ right: "RightHand", left: "LeftHand" });

/** Records without adaptations or pattern ids decode with empty lists. */
export const schema = z.object({
  id: z.string(),
  pieceId: z.string(),
  firstMeasure: z.int(),
  lastMeasure: z.int(),
  adaptations: z.array(adaptationSchema()).default([]),
  level: z.int(),
  patternIds: z.array(z.string()).default([]),
  tempoBpm: z.int(),
  musicXml: z.string(),
  createdAt: z.int(),
}) satisfies z.ZodType<Exercise>;

/** An adaptation as stored with an exercise. */
export function encodeAdaptation(adaptation: Adaptation): Json {
  switch (adaptation.kind) {
    case "Transposed":
      return {
        kind: "transpose",
        semitones: adaptation.semitones,
        targetFifths: adaptation.targetFifths,
        mode: adaptation.mode === "Minor" ? "minor" : "major",
      };
    case "OneHand":
      return { kind: "oneHand", hand: encodeHand(adaptation.value) };
    case "OctaveShift":
      return {
        kind: "octaveShift",
        hand: encodeHand(adaptation.hand),
        octaves: adaptation.octaves,
      };
    case "ThinnedChords":
      return { kind: "thinChords" };
    case "OrnamentsRemoved":
      return { kind: "removeOrnaments" };
    case "Augmented":
      return { kind: "augment" };
    case "TopVoiceOnly":
      return { kind: "topVoice" };
  }
}

function adaptationSchema() {
  return z.discriminatedUnion("kind", [
    z
      .object({
        kind: z.literal("transpose"),
        semitones: z.int(),
        targetFifths: z.int(),
        mode: z.enum(["major", "minor"]).default("major"),
      })
      .transform(
        ({ semitones, targetFifths, mode }): Adaptation => ({
          kind: "Transposed",
          semitones,
          targetFifths,
          mode: mode === "minor" ? "Minor" : "Major",
        }),
      ),
    z
      .object({ kind: z.literal("oneHand"), hand: handSchema })
      .transform(({ hand }): Adaptation => ({ kind: "OneHand", value: hand })),
    z
      .object({
        kind: z.literal("octaveShift"),
        hand: handSchema,
        octaves: z.int(),
      })
      .transform(
        ({ hand, octaves }): Adaptation => ({
          kind: "OctaveShift",
          hand,
          octaves,
        }),
      ),
    tagOnly("thinChords", { kind: "ThinnedChords" }),
    tagOnly("removeOrnaments", { kind: "OrnamentsRemoved" }),
    tagOnly("augment", { kind: "Augmented" }),
    tagOnly("topVoice", { kind: "TopVoiceOnly" }),
  ]);
}

function tagOnly<const Kind extends string>(
  kind: Kind,
  adaptation: Adaptation,
) {
  return z.object({ kind: z.literal(kind) }).transform(() => adaptation);
}

function encodeHand(hand: Hand): Json {
  return hand === "RightHand" ? "right" : "left";
}
