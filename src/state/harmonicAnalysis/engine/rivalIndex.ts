/**
 * Which hypotheses compete with which. Two hypotheses are rivals if they competed at any event while both were still possible,
 * so that hypotheses the notes later set aside, or whose spans later shrank apart, stay rivals at the events where they clashed.
 */
import {
  competitorsOf,
  type Hypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";

/** The rivals of each shown hypothesis, given the hypotheses after each event, leaving out those not shown. */
export function rivalIndexOf(
  hypothesesByEvent: readonly ReadonlyMap<string, Hypothesis>[],
  shownIds: ReadonlySet<string>,
): ReadonlyMap<string, readonly string[]> {
  const index = new Map([...shownIds].map((id) => [id, new Set<string>()]));
  for (const hypotheses of hypothesesByEvent)
    for (const hypothesis of hypotheses.values()) {
      const rivals = index.get(hypothesis.id);
      if (rivals === undefined || !isLive(hypothesis)) continue;
      for (const rival of rivalsOf(hypotheses, hypothesis))
        if (shownIds.has(rival)) rivals.add(rival);
    }
  return new Map([...index].map(([id, rivals]) => [id, [...rivals]]));
}

/**
 * The hypotheses that compete with this one: those of its layer over the same music, leaving out hypotheses that combine others,
 * and for an embellishing tone, the other roles of its note, including those its next note ruled out.
 */
function rivalsOf(
  all: ReadonlyMap<string, Hypothesis>,
  hypothesis: Hypothesis,
): readonly string[] {
  if (isCombined(hypothesis))
    return isBarePhrase(hypothesis)
      ? competitorsOf(all, hypothesis)
          .filter(isBarePhrase)
          .map((other) => other.id)
      : [];
  if (hypothesis.kind !== "Embellishment")
    return competitorsOf(all, hypothesis)
      .filter((other) => !isCombined(other))
      .map((other) => other.id);
  return [...all.values()]
    .filter(
      (other) =>
        other.kind === "Embellishment" &&
        other.noteId === hypothesis.noteId &&
        other.id !== hypothesis.id,
    )
    .map((other) => other.id);
}

/**
 * Whether the hypothesis combines others, as a succession, a figure or a phrase does, or groups notes into a voice beside the others, as a melody or inner voice does.
 * Such a hypothesis conflicts with others only through the hypotheses it rests on, except that phrases over the same music divide it differently and so compete.
 */
function isCombined(hypothesis: Hypothesis): boolean {
  return ["Succession", "Figure", "Phrase", "Line"].includes(hypothesis.kind);
}

function isBarePhrase(hypothesis: Hypothesis): boolean {
  return (
    hypothesis.kind === "Phrase" &&
    ["phrase", "phrase-begun"].includes(hypothesis.pattern.id)
  );
}
