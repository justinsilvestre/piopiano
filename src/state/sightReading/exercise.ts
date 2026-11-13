/**
 * One sight-reading excerpt. It keeps its own MusicXML so that its history survives a deleted source piece.
 * Measures are written positions in the source piece, counted from 0.
 */
import { clamp, indexes } from "#core/basics.ts";
import * as D from "#core/decode.ts";
import type { Json } from "#core/json.ts";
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
 * `OctaveShift` moves one hand's notes by the given number of octaves, up when positive.
 * `ThinnedChords` reduces each chord of three or more notes in one hand to its lowest and highest notes,
 * and `OrnamentsRemoved` takes away ornaments and grace notes, keeping the main notes.
 * `Augmented` doubles every note value and rewrites the meter so that the barlines fall in the same places, as 2/4 becomes 4/4.
 * `TopVoiceOnly` keeps only the highest note at each moment of the right hand.
 */
export type Adaptation =
  | Readonly<{ kind: "Transposed"; semitones: number; targetFifths: number }>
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

/** Records without adaptations or pattern ids decode with empty lists. */
export const decoder: D.Decoder<Exercise> = D.combine<Exercise>({
  id: D.field("id", D.string),
  pieceId: D.field("pieceId", D.string),
  firstMeasure: D.field("firstMeasure", D.int),
  lastMeasure: D.field("lastMeasure", D.int),
  adaptations: listOrEmpty("adaptations", adaptationDecoder()),
  level: D.field("level", D.int),
  patternIds: listOrEmpty("patternIds", D.string),
  tempoBpm: D.field("tempoBpm", D.int),
  musicXml: D.field("musicXml", D.string),
  createdAt: D.field("createdAt", D.int),
});

function listOrEmpty<T>(
  name: string,
  itemDecoder: D.Decoder<T>,
): D.Decoder<T[]> {
  return D.andThen(
    (present) =>
      present === undefined
        ? D.succeed<T[]>([])
        : D.field(name, D.list(itemDecoder)),
    D.maybe(D.field(name, D.value)),
  );
}

/** An adaptation in the shape the excerpt builder takes. */
export function encodeAdaptation(adaptation: Adaptation): Json {
  switch (adaptation.kind) {
    case "Transposed":
      return {
        kind: "transpose",
        semitones: adaptation.semitones,
        targetFifths: adaptation.targetFifths,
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

function adaptationDecoder(): D.Decoder<Adaptation> {
  return D.andThen(
    (kind: string): D.Decoder<Adaptation> => {
      switch (kind) {
        case "transpose":
          return D.map(
            ({ semitones, targetFifths }) =>
              ({
                kind: "Transposed",
                semitones,
                targetFifths,
              }) satisfies Adaptation,
            D.combine<{ semitones: number; targetFifths: number }>({
              semitones: D.field("semitones", D.int),
              targetFifths: D.field("targetFifths", D.int),
            }),
          );
        case "oneHand":
          return D.map<Hand, Adaptation>(
            (value) => ({ kind: "OneHand", value }) satisfies Adaptation,
            D.field("hand", handDecoder),
          );
        case "octaveShift":
          return D.map(
            ({ hand, octaves }) =>
              ({ kind: "OctaveShift", hand, octaves }) satisfies Adaptation,
            D.combine<{ hand: Hand; octaves: number }>({
              hand: D.field("hand", handDecoder),
              octaves: D.field("octaves", D.int),
            }),
          );
        case "thinChords":
          return D.succeed({ kind: "ThinnedChords" });
        case "removeOrnaments":
          return D.succeed({ kind: "OrnamentsRemoved" });
        case "augment":
          return D.succeed({ kind: "Augmented" });
        case "topVoice":
          return D.succeed({ kind: "TopVoiceOnly" });
        default:
          return D.fail(`Unknown adaptation: ${kind}`);
      }
    },
    D.field("kind", D.string),
  );
}

function encodeHand(hand: Hand): Json {
  return hand === "RightHand" ? "right" : "left";
}

const handDecoder: D.Decoder<Hand> = D.andThen((value: string) => {
  switch (value) {
    case "right":
      return D.succeed<Hand>("RightHand");
    case "left":
      return D.succeed<Hand>("LeftHand");
    default:
      return D.fail<Hand>(`Unknown hand: ${value}`);
  }
}, D.string);
