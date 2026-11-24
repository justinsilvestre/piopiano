/**
 * How the engine's standing with one of the experts' readings changed from one run to another, given how it parted from that reading in each.
 * Offered in hindsight means preferred, or offered and not preferred.
 */

import type { CadenceStanding } from "../cadences/cadence-standing.ts";
import type { Parting } from "../readings/agreed-partings.ts";

/**
 * Lost: offered in hindsight before and not after. Weakened: preferred before, offered and not preferred after.
 * Gained and Strengthened: the reverse. OfferedAtTheTimeOnly: offered in hindsight in neither run, offered at the time only after.
 * NoLongerOfferedAtTheTime: the reverse of that.
 */
export type Change =
  | "Lost"
  | "Weakened"
  | "Gained"
  | "Strengthened"
  | "OfferedAtTheTimeOnly"
  | "NoLongerOfferedAtTheTime";

/** The changes in the order a report lists them: losses in hindsight first, then gains, then the changes at the time only. */
export const CHANGES = [
  "Lost",
  "Weakened",
  "Gained",
  "Strengthened",
  "OfferedAtTheTimeOnly",
  "NoLongerOfferedAtTheTime",
] as const satisfies readonly Change[];

export const CHANGE_WORDS = {
  Lost: "Lost",
  Weakened: "Weakened",
  Gained: "Gained",
  Strengthened: "Strengthened",
  OfferedAtTheTimeOnly: "Offered at the time only",
  NoLongerOfferedAtTheTime: "No longer offered at the time",
} as const satisfies Record<Change, string>;

const isOfferedInHindsight = (parting: Parting) =>
  parting === "Preferred" || parting === "NotPreferred";

/** The change from one parting to the other, or undefined where there is none. */
export function changeOf(before: Parting, after: Parting): Change | undefined {
  if (before === after) return undefined;
  const was = isOfferedInHindsight(before);
  const is = isOfferedInHindsight(after);
  if (was && !is) return "Lost";
  if (!was && is) return "Gained";
  if (was) return after === "Preferred" ? "Strengthened" : "Weakened";
  return after === "Dropped"
    ? "OfferedAtTheTimeOnly"
    : "NoLongerOfferedAtTheTime";
}

export const isWorse = (change: Change) =>
  change === "Lost" || change === "Weakened";

export const isBetter = (change: Change) =>
  change === "Gained" || change === "Strengthened";

/** How the engine parts from an expert's cadence, as from a shared reading: named counts as offered. */
export function cadencePartingOf(
  atTheTime: CadenceStanding,
  hindsight: CadenceStanding,
): Parting {
  if (hindsight === "Preferred") return "Preferred";
  if (hindsight === "Named") return "NotPreferred";
  return atTheTime === "Preferred" || atTheTime === "Named"
    ? "Dropped"
    : "NeverOffered";
}
