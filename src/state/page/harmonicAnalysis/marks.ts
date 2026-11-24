/**
 * A mark is a short upright line on the line of a bar or tab, at a place where the same reading may begin instead (see `beginnings.ts`).
 * It stands for a reading of its own: pointing at it says where and how likely, and choosing it chooses that reading.
 */
import type {
  Analysis,
  Hypothesis,
  Layer,
  Standing,
} from "#state/harmonicAnalysis/analysis.ts";
import type { Belief } from "#state/harmonicAnalysis/belief.ts";
import type { Rank } from "#state/harmonicAnalysis/beliefRank.ts";
import { label } from "#state/harmonicAnalysis/position.ts";
import { likelihoodWord } from "#state/harmonicAnalysis/wording.ts";
import { laneOf } from "#state/page/harmonicAnalysis/heldHarmony.ts";
import { isForm } from "#state/page/harmonicAnalysis/phraseForms.ts";
import { phraseFormNamed } from "#state/page/harmonicAnalysis/phraseNames.ts";
import type { Emphasis } from "#state/page/harmonicAnalysis/timeline.ts";
import { tonicizationOf } from "#state/page/harmonicAnalysis/tonicizations.ts";

export type Mark = Readonly<{
  /** The id of the reading the mark stands for. */
  id: string;
  /** Where the reading begins, in whole notes. */
  time: number;
  likelihood: number;
  standing: Standing;
  /** How the reading stands next to the others, for the mark's weight and its word. */
  rank: Rank;
  /** What the mark says when pointed at: where the reading may begin and how likely that is. */
  sentence: string;
  /** What the mark says where it is drawn at the start of its bar, since the place it stands for lies under another bar. */
  sentenceEarlier: string;
  emphasis: Emphasis;
}>;

/** The marks of a bar's other beginnings, given how each reading ranks and how it relates to the chosen reading. */
export function marksOf(
  analysis: Analysis,
  beginnings: readonly Belief[],
  rankOf: (belief: Belief) => Rank,
  emphasisOf: (id: string) => Emphasis,
): readonly Mark[] {
  return beginnings.map((belief) => {
    const rank = markRankOf(rankOf(belief));
    const { hypothesis, span, standing } = belief;
    const place = label(analysis, span.start);
    const rest = `instead, at ${place.charAt(0).toLowerCase()}${place.slice(1)}. ${likelihoodWord(standing, rank)}.`;
    const noun = nounOf(analysis, hypothesis);
    return {
      id: hypothesis.id,
      time: span.start,
      likelihood: belief.likelihood,
      standing,
      rank,
      emphasis: emphasisOf(hypothesis.id),
      sentence: `This ${noun} may begin here ${rest}`,
      sentenceEarlier: `This ${noun} may begin earlier ${rest}`,
    };
  });
}

/**
 * The rank a reading is given where it stands as another beginning of a bar: the bar's beginning is the one the screen follows,
 * so another beginning is nearly as likely at best, as a reading drawn beside the one followed is.
 */
export function markRankOf(rank: Rank): Rank {
  return rank === "MostLikely" ? "Close" : rank;
}

/** What a mark's sentence calls the reading: a group, a phrase, a form of phrases by its name, a tonicization by the chord it tonicizes, or a reading of the numerals row by its kind. */
function nounOf(analysis: Analysis, hypothesis: Hypothesis): string {
  const found = tonicizationOf(analysis, hypothesis);
  if (found !== undefined) return `tonicization of ${found.numeral}`;
  if (isForm(hypothesis))
    return phraseFormNamed(hypothesis).label.toLowerCase();
  const word = READING_WORDS[hypothesis.layer];
  if (word !== undefined) return word;
  return laneOf(hypothesis) === "Function" && hypothesis.pattern !== undefined
    ? hypothesis.pattern.name.toLowerCase()
    : "reading";
}

const READING_WORDS: Partial<Record<Layer, string>> = {
  Group: "group",
  Phrase: "phrase",
};
