/** What is heard at an event, described without interpreting it, such as "C in the right hand, over C in the left hand." */
import type { Heard } from "#state/harmonicAnalysis/observations/heard.ts";
import { nameOf } from "#state/harmonicAnalysis/observations/pitch.ts";
import type { Hand } from "#state/score/hand.ts";

export function heardText(heard: Heard): string {
  const struck = heard.notes.filter(
    (note) => note.eventIndex === heard.eventIndex,
  );
  const inHand = (hand: Hand) =>
    struck
      .filter((note) => note.hand === hand)
      .map((note) => nameOf(note.spelling))
      .join(" and ");
  const right = inHand("RightHand");
  const left = inHand("LeftHand");
  if (right === "")
    return left === "" ? "Nothing new begins." : `${left} in the left hand.`;
  return left === ""
    ? `${right} in the right hand.`
    : `${right} in the right hand, over ${left} in the left hand.`;
}
