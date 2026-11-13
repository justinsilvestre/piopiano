/** What is heard at a step of a score, said plainly and without interpreting it. */
import { sortBy } from "#core/compare.ts";
import type { Hand } from "#state/score/hand.ts";
import type { Spelling } from "#state/score/notation.ts";
import type { Note, Step } from "#state/score/step.ts";

/** A sentence or two naming the notes each hand strikes at a step, and what a hand that strikes nothing does instead. */
export function heardAt(step: Step): string {
  const hands: readonly Hand[] = ["RightHand", "LeftHand"];
  const struck = hands.flatMap((hand) => {
    const names = namesOf(step, hand, (note) => !note.tiedFromPrevious);
    return names === "" ? [] : [`${handName(hand, "Sentence")}: ${names}.`];
  });
  const others = hands.flatMap((hand) => {
    if (namesOf(step, hand, (note) => !note.tiedFromPrevious) !== "") return [];
    const held = namesOf(step, hand, (note) => note.tiedFromPrevious);
    if (held !== "") return [`The ${handName(hand, "Inline")} holds ${held}.`];
    return step.rests.some((rest) => rest.hand === hand)
      ? [`The ${handName(hand, "Inline")} rests.`]
      : [];
  });
  return [...(struck.length === 0 ? ["No new note."] : struck), ...others].join(
    " ",
  );
}

/** The names of the notes of one hand that pass a test, from the lowest up, each name once. */
function namesOf(
  step: Step,
  hand: Hand,
  isWanted: (note: Note) => boolean,
): string {
  const wanted = step.notes.filter(
    (note) => note.hand === hand && isWanted(note),
  );
  const names = sortBy((note) => note.midi, wanted).map((note) =>
    nameOf(note.spelling),
  );
  return listed([...new Set(names)]);
}

function nameOf({ letter, alter }: Spelling): string {
  if (alter > 0) return letter + "♯".repeat(alter);
  return letter + "♭".repeat(-alter);
}

function handName(hand: Hand, place: "Sentence" | "Inline"): string {
  const side = hand === "RightHand" ? "right" : "left";
  return place === "Sentence"
    ? `${side.charAt(0).toUpperCase()}${side.slice(1)} hand`
    : `${side} hand`;
}

/** A list in words: "C", "C and E", or "C, E, and G". */
function listed(names: readonly string[]): string {
  if (names.length <= 2) return names.join(" and ");
  return `${names.slice(0, -1).join(", ")}, and ${names.at(-1)}`;
}
