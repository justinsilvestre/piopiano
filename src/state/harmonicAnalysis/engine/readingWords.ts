/** Words for what a chord does in its key, for the sentences that state readings. */
import type { Numeral } from "#state/harmonicAnalysis/patterns/numeral.ts";

const DEGREE_NAMES = [
  "the tonic",
  "the supertonic",
  "the mediant",
  "the subdominant",
  "the dominant",
  "the submediant",
  "the leading-tone chord",
];

/** What the chord does, such as "the dominant", or for an applied chord, what it leads to. */
export function functionName(numeral: Numeral): string {
  if (numeral.kind === "Diatonic")
    return DEGREE_NAMES[numeral.degree - 1] ?? "a chord of the key";
  const [own, target] = numeral.text.split("/");
  const leads = own?.startsWith("V")
    ? "a dominant leads to its tonic"
    : "a leading-tone chord leads to its tonic";
  return `which leads to ${target} the way ${leads}`;
}
