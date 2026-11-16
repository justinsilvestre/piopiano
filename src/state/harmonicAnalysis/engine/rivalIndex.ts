/**
 * Which hypotheses compete with which. Two hypotheses are rivals if they competed at any event while both were still possible,
 * so that hypotheses the notes later set aside, or whose spans later shrank apart, stay rivals at the events where they clashed.
 * A hypothesis never competes with one it rests on, directly or through others, as a cadential six-four rests on the chords it joins.
 * A cadence competes with every phrase that divides the music otherwise than the phrases it ends.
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
  for (const hypotheses of hypothesesByEvent) {
    const restsOn = groundsFinder(hypotheses);
    const phrases = [...hypotheses.values()].filter(
      (each) => isBarePhrase(each) && isLive(each),
    );
    for (const hypothesis of hypotheses.values()) {
      const rivals = index.get(hypothesis.id);
      if (rivals === undefined || !isLive(hypothesis)) continue;
      const found = [
        ...rivalsOf(hypotheses, hypothesis),
        ...phrasesAgainst(phrases, hypothesis),
      ];
      for (const rival of found)
        if (
          shownIds.has(rival) &&
          !restsOn(hypothesis.id).has(rival) &&
          !restsOn(rival).has(hypothesis.id)
        )
          rivals.add(rival);
    }
  }
  return new Map([...index].map(([id, rivals]) => [id, [...rivals]]));
}

/** For a hypothesis by id, the ids of all it rests on, directly or through others, each worked out once. */
function groundsFinder(
  hypotheses: ReadonlyMap<string, Hypothesis>,
): (id: string) => ReadonlySet<string> {
  const known = new Map<string, Set<string>>();
  const groundsOf = (id: string): ReadonlySet<string> => {
    const found = known.get(id);
    if (found !== undefined) return found;
    const grounds = new Set<string>();
    known.set(id, grounds);
    for (const ground of hypotheses.get(id)?.restsOn ?? []) {
      grounds.add(ground);
      for (const further of groundsOf(ground)) grounds.add(further);
    }
    return grounds;
  };
  return groundsOf;
}

/**
 * The phrases a cadence cannot be heard with: those that do not end with it and overlap every phrase that does.
 * A cadence is the end of a phrase, so hearing it means hearing one of the phrases it ends.
 */
function phrasesAgainst(
  phrases: readonly Hypothesis[],
  hypothesis: Hypothesis,
): readonly string[] {
  if (hypothesis.kind !== "Cadence") return [];
  const endsWith = (phrase: Hypothesis) =>
    phrase.kind === "Phrase" && phrase.cadenceIds.includes(hypothesis.id);
  const own = phrases.filter(endsWith);
  if (own.length === 0) return [];
  return phrases
    .filter(
      (other) =>
        !endsWith(other) && own.every((phrase) => overlap(phrase, other)),
    )
    .map((other) => other.id);
}

function overlap(first: Hypothesis, second: Hypothesis): boolean {
  const endsAfter = (span: Hypothesis, event: number) =>
    span.end === undefined || span.end > event;
  return endsAfter(first, second.start) && endsAfter(second, first.start);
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
