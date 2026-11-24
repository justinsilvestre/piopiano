/** How the screen names the reading an expectation or a part of a note's tension comes from. */
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";

/** The reading's name: the pattern of a note's role, such as "Passing tone", and the label of anything else, such as "C: V". */
export function readingNameOf(hypothesis: Hypothesis | undefined): string {
  if (hypothesis === undefined) return "";
  return hypothesis.kind === "Embellishment" || hypothesis.kind === "Pedal"
    ? hypothesis.pattern.name
    : hypothesis.label;
}

/** How the music is heard under the reading, as "in C major", "as C: V", or "as a passing tone". */
export function heardAsOf(hypothesis: Hypothesis | undefined): string {
  if (hypothesis === undefined) return "";
  if (hypothesis.kind === "Key") return `in ${hypothesis.label}`;
  return NAMED_BY_PATTERN.includes(hypothesis.kind)
    ? `as ${withArticle(hypothesis.pattern.name.toLowerCase())}`
    : `as ${hypothesis.label}`;
}

const NAMED_BY_PATTERN: readonly Hypothesis["kind"][] = [
  "Embellishment",
  "Pedal",
  "Phrase",
  "Cadence",
  "EmbellishingChord",
];

function withArticle(words: string): string {
  return `${/^[aeiou]/.test(words) ? "an" : "a"} ${words}`;
}
