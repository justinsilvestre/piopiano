/**
 * Embellishing tones: notes outside the chord that decorate its tones, named by how they are approached and left,
 * by step, by leap, or by common tone, and by whether they fall at the start of the chord.
 */
import { isStep } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import {
  burstein,
  kostka,
  type Pattern,
} from "#state/harmonicAnalysis/patterns/pattern.ts";

export type Role =
  | "Passing"
  | "Neighbor"
  | "IncompleteNeighbor"
  | "Suspension"
  | "Retardation"
  | "Anticipation"
  | "Pedal";

/** How a line reaches a note or leaves it: by repeating or holding the same pitch, by step, or by leap. */
export type Motion = "CommonTone" | "Step" | "Leap";

const embellishment = (
  role: Role,
  id: string,
  name: string,
  definition: string,
  page: number,
  variants: Pattern["variants"],
): Pattern & Readonly<{ role: Role }> => ({
  id,
  role,
  name,
  layer: "Melody",
  definition,
  citation: burstein(page),
  variants,
  presupposes: ["triad-Major"],
});

export const passingTone = embellishment(
  "Passing",
  "passing-tone",
  "Passing tone",
  "A note outside the chord that fills the space between two different chord tones, approached and left by step in the same direction.",
  129,
  [
    {
      text: "Kostka lets the notes on either side be outside the chord as well, so that two passing tones in a row can fill a fourth.",
      citation: kostka(187),
    },
  ],
);

export const neighborTone = embellishment(
  "Neighbor",
  "neighbor-tone",
  "Neighbor tone",
  "A note outside the chord that decorates a single chord tone, leaving it by step and returning to it by step in the opposite direction.",
  129,
  [],
);

export const incompleteNeighborTone = embellishment(
  "IncompleteNeighbor",
  "incomplete-neighbor-tone",
  "Incomplete neighbor tone",
  "A note outside the chord that is approached by step and left by leap, or approached by leap and left by step.",
  133,
  [
    {
      text: "Kostka splits it in two. An appoggiatura is approached by leap and left by step; an escape tone is approached by step and left by leap in the opposite direction.",
      citation: kostka(205),
    },
  ],
);

export const suspension = embellishment(
  "Suspension",
  "suspension",
  "Suspension",
  "An accented note outside the chord, sounding as the chord arrives, that is approached by common tone from a note of the chord before and resolves down by step.",
  130,
  [
    {
      text: "Kostka does not require the accent, only that suspensions almost always fall on a strong beat or part of a beat. He also allows a consonant suspension, and a resolution delayed by notes in between.",
      citation: kostka(195),
    },
  ],
);

export const retardation = embellishment(
  "Retardation",
  "retardation",
  "Retardation",
  "An accented note outside the chord, sounding as the chord arrives, that is approached by common tone and resolves up by step.",
  133,
  [],
);

export const anticipation = embellishment(
  "Anticipation",
  "anticipation",
  "Anticipation",
  "An unaccented note outside the chord, sounding after the chord arrives, that is approached by step and left by common tone.",
  133,
  [
    {
      text: "Kostka allows an anticipation to be approached by leap, and requires its pitch to belong to the chord that follows and not to the chord it sounds over.",
      citation: kostka(208),
    },
  ],
);

export const pedalPoint = embellishment(
  "Pedal",
  "pedal-point",
  "Pedal point",
  "A single tone sustained while the chords around it change. Rather than decorating a chord, it is itself decorated by the chords above it.",
  286,
  [
    {
      text: "Kostka adds that the pedal begins as a chord tone and becomes one again once the harmony agrees with it, and that it may lie in an upper voice, hold two pitches, or be struck again.",
      citation: kostka(210),
    },
  ],
);

export const embellishmentPatterns = [
  passingTone,
  neighborTone,
  incompleteNeighborTone,
  suspension,
  retardation,
  anticipation,
  pedalPoint,
] as const;

export function patternOfRole(role: Role): Pattern {
  return (
    embellishmentPatterns.find((pattern) => pattern.role === role) ??
    passingTone
  );
}

/**
 * How much of an embellishing tone's definition a note meets while the next note in its line is unknown:
 * lying outside the chord and being approached as the definition says, but not yet being left as it says.
 * The share is a choice, not from a source.
 */
export const OPEN_EMBELLISHMENT_FIT = 2 / 3;

/** The conditions of each embellishing tone's definition, as the analysis checks them. */
export const embellishmentConditions = {
  approached:
    "It lies outside the chord and is approached as its kind requires.",
  left: {
    Passing: "It is left by step in the same direction.",
    Neighbor: "It returns by step to the note it left.",
    IncompleteNeighbor:
      "It is left by leap after a step, or by step after a leap.",
    Suspension: "It resolves down by step.",
    Retardation: "It resolves up by step.",
    Anticipation: "It is left by common tone.",
    Pedal: "A chord it belongs to returns while it is still held.",
  } satisfies Record<Role, string>,
} as const;

/** The conditions of a pedal point's definition besides its return to the harmony, as the analysis checks them (Kostka, Payne & Almén, p. 210; Burstein & Straus, p. 286). */
export const pedalConditions = {
  begins:
    "It begins in the chord on its own root, the tonic or the dominant of the key.",
  leftOut: "It goes on beneath chords on other roots, which embellish it.",
} as const;

export function motionBetween(midi: number, nextMidi: number): Motion {
  if (midi === nextMidi) return "CommonTone";
  return isStep(midi, nextMidi) ? "Step" : "Leap";
}

/**
 * The roles a note outside the chord can still take once it has been approached, before the next note in its line is heard.
 * An anticipation is unaccented and a suspension or retardation accented, so whether the note falls at the chord's start decides between them.
 */
export function rolesApproached(
  approach: Motion,
  isAtChordStart: boolean,
): readonly Role[] {
  switch (approach) {
    case "CommonTone":
      return isAtChordStart ? ["Suspension", "Retardation"] : [];
    case "Leap":
      return ["IncompleteNeighbor"];
    case "Step":
      return isAtChordStart
        ? ["Passing", "Neighbor", "IncompleteNeighbor"]
        : ["Passing", "Neighbor", "IncompleteNeighbor", "Anticipation"];
  }
}

/**
 * The roles a listener expects of a note outside the chord as it is approached, which open as hypotheses at once.
 * Most embellishing tones are approached and left by step or by common tone (Kostka, Payne & Almén, p. 205),
 * so a note reached by step is expected to pass on or to turn back. That it is an escape tone or an anticipation shows only when it is left.
 */
export function rolesExpected(
  approach: Motion,
  isAtChordStart: boolean,
): readonly Role[] {
  return rolesApproached(approach, isAtChordStart).filter(
    (role) => approach !== "Step" || role === "Passing" || role === "Neighbor",
  );
}

/** The role a note takes in its line, from the pitches before it, of it, and after it, if the line gives it one. */
export function roleInLine(
  beforeMidi: number,
  midi: number,
  afterMidi: number,
): Role | undefined {
  const approach = motionBetween(beforeMidi, midi);
  const departure = motionBetween(midi, afterMidi);
  const isOnward = Math.sign(afterMidi - midi) === Math.sign(midi - beforeMidi);
  if (approach === "CommonTone")
    return departure !== "Step"
      ? undefined
      : afterMidi < midi
        ? "Suspension"
        : "Retardation";
  if (approach === "Leap")
    return departure === "Step" ? "IncompleteNeighbor" : undefined;
  switch (departure) {
    case "CommonTone":
      return "Anticipation";
    case "Leap":
      return "IncompleteNeighbor";
    case "Step":
      return isOnward
        ? "Passing"
        : afterMidi === beforeMidi
          ? "Neighbor"
          : undefined;
  }
}
