/**
 * Which phrase a cadence ends, as the phrase layer labels it. Both books define a cadence as the end of a phrase
 * (Kostka, Payne & Almén, p. 147; Burstein & Straus, p. 112), and the label says whether a likely phrase, or a likely cadenced group of phrases, is heard to end with it, and which.
 * A cadence stands on its own content, its chords, metre and melody, whatever the label says.
 * Caplin separates a cadence's content from its function of ending a unit, which depends on where it falls in the form (*Cadence*, pp. 33–34),
 * and lets a cadence close a small unit with no effect on the larger one around it (pp. 36–37).
 * An evaded cadence ends no phrase, since the music goes on past it (Burstein & Straus, p. 176), so it has no label.
 * A cadence that ends a closing section after a perfect authentic cadence keeps its standing: its content is cadential,
 * though its function there is postcadential, ending a codetta after the end (Caplin, Cadence, pp. 38–39).
 * So does a half cadence that restates the dominant in a standing on the dominant after a half cadence (p. 38).
 */
import type { Ranking } from "#state/harmonicAnalysis/analysis.ts";
import {
  type CadenceHypothesis,
  type GroupingHypothesis,
  type Hypothesis,
  isLive,
  type Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  dependentsOf,
  ofKinds,
} from "#state/harmonicAnalysis/engine/revision.ts";
import {
  cadencedGroup,
  cadenceFit,
  closingSection,
  isPostcadential,
  phrase,
} from "#state/harmonicAnalysis/patterns/cadence.ts";

/** The findings the layers of grouping give a cadence about the unit it ends. */
export const cadenceLabels = {
  ended: "A likely phrase ends with it.",
  closesGroup: "It closes a likely group of phrases.",
  endsCodetta:
    "It ends a codetta after the cadence that closed the group before.",
  endsStanding:
    "It restates the dominant of the half cadence that closed the group before.",
  unended: "No likely phrase ends with it.",
} as const;

const LABELS: ReadonlySet<string> = new Set(Object.values(cadenceLabels));

/** The cadence's label from the layers of grouping, if it has one. */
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

/**
 * The live cadences whose label the units of grouping change: those with no label yet, and those whose label no longer names a likely unit that ends with them.
 * A new label names the likeliest unit ending with the cadence as the rankings given stand, a cadenced group before a phrase as likely,
 * since the group is the larger unit the cadence closes (Caplin, Cadence, p. 16).
 */
export function cadencesLabelledByPhrases(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  rankings: readonly Ranking[] = [],
): readonly CadenceHypothesis[] {
  const unitsEnding = unitsEndingFinder(hypotheses);
  const shortfallOf = shortfallFinder(rankings);
  return ofKinds(hypotheses, ["Cadence"]).flatMap(
    (each): readonly CadenceHypothesis[] => {
      if (each.kind !== "Cadence" || each.cadence === "Evaded") return [];
      if (!isLive(each)) return [];
      const ending = unitsEnding(each.id);
      const label = phraseLabelOf(each);
      const isCurrent =
        label !== undefined &&
        (label.via === undefined
          ? ending.length === 0
          : ending.some((one) => one.id === label.via));
      if (isCurrent) return [];
      const [likeliest] = [...ending].sort(
        (one, other) =>
          shortfallOf(one.id) - shortfallOf(other.id) ||
          levelRank(other) - levelRank(one),
      );
      return [
        {
          ...each,
          fit: likeliest === undefined ? cadenceFit(each.cadence) : 1,
          reasons: [
            ...each.reasons.filter((one) => one !== label),
            labelNaming(likeliest),
          ],
        },
      ];
    },
  );
}

/**
 * For a cadence by id, the live phrases and cadenced groups, settled or not, that end with it.
 * A cadence that one ends with is as likely as the likeliest of them, however likely its chords are.
 */
export function unitsEndingFinder(
  hypotheses: ReadonlyMap<string, Hypothesis>,
): (cadenceId: string) => readonly GroupingHypothesis[] {
  return (cadenceId) =>
    dependentsOf(hypotheses, cadenceId).flatMap((id) => {
      const each = hypotheses.get(id);
      return (each?.kind === "Phrase" && each.pattern === phrase) ||
        (each?.kind === "CadencedGroup" &&
          (each.pattern === cadencedGroup || isPostcadential(each.pattern)))
        ? isLive(each) && each.cadenceIds.includes(cadenceId)
          ? [each]
          : []
        : [];
    });
}

/** How far each hypothesis falls behind the best path of its layer in the rankings: nothing on it, infinitely far where it is not ranked. */
function shortfallFinder(rankings: readonly Ranking[]): (id: string) => number {
  const shortfalls = new Map<string, number>();
  for (const { best, alternatives } of rankings) {
    for (const each of alternatives) shortfalls.set(each.id, each.shortfall);
    for (const each of best) shortfalls.set(each.id, 0);
  }
  return (id) => shortfalls.get(id) ?? Infinity;
}

function levelRank(unit: GroupingHypothesis): number {
  return unit.kind === "CadencedGroup" ? 2 : 1;
}

function labelNaming(unit: GroupingHypothesis | undefined): Reason {
  if (unit === undefined)
    return {
      condition: cadenceLabels.unended,
      isMet: false,
      isFinding: true,
      noteIds: [],
    };
  return {
    condition:
      unit.pattern === closingSection
        ? cadenceLabels.endsCodetta
        : isPostcadential(unit.pattern)
          ? cadenceLabels.endsStanding
          : unit.kind === "CadencedGroup"
            ? cadenceLabels.closesGroup
            : cadenceLabels.ended,
    isMet: true,
    isFinding: true,
    noteIds: [],
    via: unit.id,
  };
}
