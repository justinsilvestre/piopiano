/**
 * Groups of phrases over one measure of 4/4, heard at one event at its end.
 * A half cadence closes the measure on beat 4. Three rival groups, still going on, end with it: one from beat 1, one from beat 2, and one, far less likely, from beat 3.
 * A perfect authentic cadence on beat 2 closes a fourth group, from beat 1, which ends somewhere else.
 */
import type { Analysis, Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import {
  at,
  because,
  emerged,
  heard,
} from "#state/harmonicAnalysis/authoring.ts";
import { type Belief, beliefsAt } from "#state/harmonicAnalysis/belief.ts";
import {
  cadencedGroup,
  halfCadence,
  perfectAuthenticCadence,
} from "#state/harmonicAnalysis/patterns/cadence.ts";
import type { Pattern } from "#state/harmonicAnalysis/patterns/pattern.ts";
import type { Shown } from "#state/page/harmonicAnalysis/barsShown.ts";

const cadence = (id: string, label: string, pattern: Pattern): Hypothesis => ({
  id,
  layer: "Cadence",
  label,
  claim: "",
  pattern,
});

const group = (
  id: string,
  closedBy: string,
  rivals: readonly string[] = [],
): Hypothesis => ({
  id,
  layer: "Group",
  label: "Cadenced group",
  claim: "One or more phrases, closed by a structural cadence at the goal.",
  pattern: cadencedGroup,
  dependsOn: [closedBy],
  dependence: "Any",
  rivals,
});

const proposed = (
  id: string,
  start: number,
  end: number | undefined,
  weight: number,
) => emerged(id, { start, end }, because("Continuity", weight, ""));

export const groupsAnalysis = {
  title: "",
  composer: "",
  excerpt: "",
  musicXml: "",
  firstMeasureNumber: 1,
  measureLength: 1,
  beatLength: 0.25,
  length: 1,
  hypotheses: [
    cadence("hc", "Half cadence in A minor", halfCadence),
    cadence(
      "pac",
      "Perfect authentic cadence in C major",
      perfectAuthenticCadence,
    ),
    group("from-beat-1", "hc", ["from-beat-2", "from-beat-3"]),
    group("from-beat-2", "hc", ["from-beat-1", "from-beat-3"]),
    group("from-beat-3", "hc", ["from-beat-1", "from-beat-2"]),
    group("to-the-pac", "pac"),
  ],
  events: [
    heard(
      at(1, 4),
      "",
      proposed("hc", at(1, 4), 1, 0.6),
      proposed("pac", at(1, 2), at(1, 3), 0.6),
      proposed("from-beat-1", 0, undefined, 0.6),
      proposed("from-beat-2", at(1, 2), undefined, 0.5),
      proposed("from-beat-3", at(1, 3), undefined, 0.05),
      proposed("to-the-pac", 0, at(1, 3), 0.4),
    ),
  ],
} satisfies Analysis;

/** The groups heard, each as a bar shown. */
export function groupsShown(): readonly Shown[] {
  return beliefsAt(groupsAnalysis, 0)
    .filter(({ hypothesis }) => hypothesis.layer === "Group")
    .map((belief) => ({ belief, isDerived: false }));
}

/** The group of the given id as heard. */
export function groupHeard(id: string): Belief {
  const found = beliefsAt(groupsAnalysis, 0).find(
    (belief) => belief.hypothesis.id === id,
  );
  if (found === undefined) throw new Error(`No group ${id}.`);
  return found;
}
