/**
 * Which phrase a cadence ends, as the phrase layer labels it. Both books define a cadence as the end of a phrase
 * (Kostka, Payne & Almén, p. 147; Burstein & Straus, p. 112), and the label says whether a likely phrase is heard to end with it, and which.
 * A cadence stands on its own content, its chords, metre and melody, whatever the label says.
 * Caplin separates a cadence's content from its function of ending a unit, which depends on where it falls in the form (*Cadence*, pp. 33–34),
 * and lets a cadence close a small unit with no effect on the larger one around it (pp. 36–37).
 * An evaded cadence ends no phrase, since the music goes on past it (Burstein & Straus, p. 176), so it has no label.
 */
import {
  type CadenceHypothesis,
  type Hypothesis,
  isLive,
  type Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  dependentsOf,
  ofKinds,
} from "#state/harmonicAnalysis/engine/revision.ts";
import {
  cadenceFit,
  phrase,
} from "#state/harmonicAnalysis/patterns/cadence.ts";

/** The findings the phrase layer gives a cadence about the phrase it ends. */
export const cadenceLabels = {
  ended: "A likely phrase ends with it.",
  unended: "No likely phrase ends with it.",
} as const;

const LABELS: ReadonlySet<string> = new Set(Object.values(cadenceLabels));

/** The cadence's label from the phrase layer, if it has one. */
export function phraseLabelOf(hypothesis: Hypothesis): Reason | undefined {
  return hypothesis.reasons.find((each) => LABELS.has(each.condition));
}

/**
 * Whether the cadence is live and not labelled as ending no likely phrase. A phrase weighs only such cadences inside it or passed on its way,
 * since a cadence that ends no likely phrase does not divide the phrases around it.
 */
export function isHeardAsGoal(hypothesis: Hypothesis): boolean {
  return (
    isLive(hypothesis) &&
    phraseLabelOf(hypothesis)?.condition !== cadenceLabels.unended
  );
}

/** The live cadences whose label the phrases change: those with no label yet, and those whose label no longer names a likely phrase that ends with them. */
export function cadencesLabelledByPhrases(
  hypotheses: ReadonlyMap<string, Hypothesis>,
): readonly CadenceHypothesis[] {
  const phrasesEnding = phrasesEndingFinder(hypotheses);
  return ofKinds(hypotheses, ["Cadence"]).flatMap(
    (each): readonly CadenceHypothesis[] => {
      if (each.kind !== "Cadence" || each.cadence === "Evaded") return [];
      if (!isLive(each)) return [];
      const endingIds = phrasesEnding(each.id).map((one) => one.id);
      const label = phraseLabelOf(each);
      const isCurrent =
        label !== undefined &&
        (label.via === undefined
          ? endingIds.length === 0
          : endingIds.includes(label.via));
      if (isCurrent) return [];
      const [ending] = endingIds;
      return [
        {
          ...each,
          fit: ending === undefined ? cadenceFit(each.cadence) : 1,
          reasons: [
            ...each.reasons.filter((one) => one !== label),
            labelNaming(ending),
          ],
        },
      ];
    },
  );
}

/**
 * For a cadence by id, the live phrases, settled or not, that end with it. A cadence that one ends with is as likely as the likeliest of them,
 * however likely its chords are.
 */
export function phrasesEndingFinder(
  hypotheses: ReadonlyMap<string, Hypothesis>,
): (cadenceId: string) => readonly Hypothesis[] {
  return (cadenceId) =>
    dependentsOf(hypotheses, cadenceId).flatMap((id) => {
      const each = hypotheses.get(id);
      return each?.kind === "Phrase" &&
        each.pattern === phrase &&
        isLive(each) &&
        each.cadenceIds.includes(cadenceId)
        ? [each]
        : [];
    });
}

function labelNaming(phraseId: string | undefined): Reason {
  return phraseId === undefined
    ? {
        condition: cadenceLabels.unended,
        isMet: false,
        isFinding: true,
        noteIds: [],
      }
    : {
        condition: cadenceLabels.ended,
        isMet: true,
        isFinding: true,
        noteIds: [],
        via: phraseId,
      };
}
