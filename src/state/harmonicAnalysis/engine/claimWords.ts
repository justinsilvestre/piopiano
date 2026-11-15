/** Words for what a chord does in its key, for the sentences that state hypotheses. */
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
  switch (numeral.kind) {
    case "Diatonic":
      return DEGREE_NAMES[numeral.degree - 1] ?? "a chord of the key";
    case "Borrowed":
      return `borrowed from the parallel minor, working like ${DEGREE_NAMES[numeral.degree - 1] ?? "a chord of the key"}`;
    case "Neapolitan":
      return "the Neapolitan, a subdominant chord";
    case "AugmentedSixth":
      return "an augmented sixth chord leading to the dominant";
    case "Augmented":
      return `${DEGREE_NAMES[numeral.degree - 1] ?? "a chord of the key"} with its fifth raised`;
    case "Applied":
      break;
  }
  const [own, target] = numeral.text.split("/");
  const leads = own?.startsWith("V")
    ? "a dominant leads to its tonic"
    : "a leading-tone chord leads to its tonic";
  return `which leads to ${target} the way ${leads}`;
}
