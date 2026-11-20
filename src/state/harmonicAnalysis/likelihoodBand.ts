/**
 * The bands of likelihood the screen names with words, such as "Nearly as likely" and "Less likely".
 * The engine records a change of likelihood only where a hypothesis moves into another band, since only that is a change a learner can see.
 */

export type Band = "MostLikely" | "Close" | "Behind" | "FarBehind";

/** A reading with at least this share of the likelihood it is up against is close, and one with at least the second share is behind. Both shares are a choice for showing, not from a source. */
const CLOSE_FROM = 0.7;
const BEHIND_FROM = 0.4;

/**
 * The band of a reading by its likelihood as a share of the likelihood it is up against.
 * Even a full share is only close: the most likely band is for the readings of the most likely way of hearing.
 */
export function bandOfShare(share: number): Exclude<Band, "MostLikely"> {
  if (share >= CLOSE_FROM) return "Close";
  return share >= BEHIND_FROM ? "Behind" : "FarBehind";
}

/** The band of a likelihood the engine works out, where full likelihood marks a hypothesis the most likely reading takes. */
export function bandOfLikelihood(likelihood: number): Band {
  return likelihood >= 1 ? "MostLikely" : bandOfShare(likelihood);
}
