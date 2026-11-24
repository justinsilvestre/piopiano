/** What a reading holds at rest, in a sentence for the closer look at it: the tonic chord of a key, or the members of a chord. */
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { wordsWithArticle } from "#state/harmonicAnalysis/patterns/chord.ts";
import { keyName } from "#state/harmonicAnalysis/patterns/key.ts";
import { tonicTriadOf } from "#state/harmonicAnalysis/patterns/stability.ts";

/** Where the reading puts the point of rest, or undefined for a reading that puts none, such as a phrase. */
export function restOf(hypothesis: Hypothesis | undefined): string | undefined {
  switch (hypothesis?.kind) {
    case "Key":
      return `In ${keyName(hypothesis.key)}, the music is at rest on the tonic chord, ${wordsWithArticle(tonicTriadOf(hypothesis.key).chord)}. Every other chord is heard as some way away from it.`;
    case "Numeral":
      return `Heard in ${keyName(hypothesis.key)}, this chord is measured against the key's tonic chord, ${wordsWithArticle(tonicTriadOf(hypothesis.key).chord)}.`;
    case "Chord":
      return "The chord's own notes are at rest within it, its root most of all. Any other note sounding with it pulls away.";
    default:
      return undefined;
  }
}
