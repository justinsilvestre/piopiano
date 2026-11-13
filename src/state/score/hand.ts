/**
 * Which hand plays a note, and which hands the user has chosen to listen to or practice.
 * The right hand plays the top staff of a piano score; the left hand plays the rest.
 */
import { lookup } from "#core/schema.ts";

export type Hand = "RightHand" | "LeftHand";

export type Hands = "Both" | "RightOnly" | "LeftOnly";

export function includes(hands: Hands, hand: Hand): boolean {
  if (hands === "Both") return true;
  if (hands === "RightOnly") return hand === "RightHand";
  return hands === "LeftOnly" && hand === "LeftHand";
}

/** The hands not covered by a selection, which the app plays on the user's behalf. */
export function other(hands: Hands): Hands | undefined {
  switch (hands) {
    case "Both":
      return undefined;
    case "RightOnly":
      return "LeftOnly";
    case "LeftOnly":
      return "RightOnly";
  }
}

export function handsLabel(hands: Hands): string {
  switch (hands) {
    case "Both":
      return "Both hands";
    case "RightOnly":
      return "Right hand";
    case "LeftOnly":
      return "Left hand";
  }
}

export const schema = lookup({ right: "RightHand", left: "LeftHand" });

export function encodeHands(hands: Hands): string {
  return handsToString(hands);
}

export const handsSchema = lookup({
  both: "Both",
  right: "RightOnly",
  left: "LeftOnly",
});

function handsToString(hands: Hands): string {
  switch (hands) {
    case "Both":
      return "both";
    case "RightOnly":
      return "right";
    case "LeftOnly":
      return "left";
  }
}
