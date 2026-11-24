/**
 * Postcadential units at the level of cadenced groups: music after a cadence that prolongs the harmony it reached, with the sense of coming after the end
 * (Caplin, Cadence, pp. 38–39; glossary, p. 589, "postcadential function").
 * - After a perfect authentic cadence, a closing section of one or more codettas prolongs the tonic. Each codetta ranges from a single chord to a four-measure phrase,
 *   and often has cadential content but no cadential function (pp. 38–39; glossary, p. 584).
 * - After a half cadence, a standing on the dominant prolongs the dominant, with ideas comparable to the codettas of a closing section (p. 38),
 *   supported by the dominant alone (glossary, p. 590).
 * A cadence that ends such a unit closes only within the unit's limited scope, not the theme before it (p. 39).
 */

import type {
  CadenceHypothesis,
  GroupingHypothesis,
  Hypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  closingSectionConditions,
  standingOnTheDominantConditions,
} from "#state/harmonicAnalysis/engine/layers/phrases/groupingLevels.ts";
import { measuresBetween } from "#state/harmonicAnalysis/engine/layers/phrases/phraseLength.ts";
import {
  endOf,
  type Goals,
} from "#state/harmonicAnalysis/engine/layers/phrases/phraseStarts.ts";
import type { Heard } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { isListed, ofKinds } from "#state/harmonicAnalysis/engine/revision.ts";
import {
  closingSection,
  isContrapuntalCadence,
  perfectAuthenticCadence,
  standingOnTheDominant,
} from "#state/harmonicAnalysis/patterns/cadence.ts";
import { keyId } from "#state/harmonicAnalysis/patterns/key.ts";
import type { Pattern } from "#state/harmonicAnalysis/patterns/pattern.ts";

/**
 * How many measures a postcadential unit may span at most, counting the measure its goal begins in: a codetta's longest (Caplin, Cadence, glossary, p. 584).
 * Caplin gives no length for a standing on the dominant; that it takes the codetta's, its ideas being comparable to codettas (p. 38), is a choice.
 */
const LONGEST_IDEA = 4;

/** The kind of postcadential unit, by the cadence it follows, the cadences that may end it, and the cadences of the key that may not end inside it. */
type Postcadence = Readonly<{
  pattern: Pattern;
  idPrefix: string;
  label: string;
  claim: string;
  conditions: Readonly<Record<string, string>>;
  isFollowed: (cadence: CadenceHypothesis) => boolean;
  isEnding: (cadence: CadenceHypothesis) => boolean;
  isInterrupting: (cadence: CadenceHypothesis) => boolean;
}>;

/** The postcadential units the cadences give, closing sections and standings on the dominant. */
export function postcadentialUnits(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  cadences: readonly CadenceHypothesis[],
  goals: Goals,
): readonly GroupingHypothesis[] {
  return [closingSectionKind, standingKind(hypotheses)].flatMap((kind) =>
    unitsOf(kind, heard, hypotheses, { cadences, goals }),
  );
}

const isHalf = (cadence: CadenceHypothesis) =>
  cadence.cadence === "Half" || cadence.cadence === "Phrygian";

const closingSectionKind: Postcadence = {
  pattern: closingSection,
  idPrefix: "closing-section",
  label: "Closing section",
  claim:
    "Music after the perfect authentic cadence that prolongs its tonic, up to an authentic cadence of limited scope.",
  conditions: closingSectionConditions,
  isFollowed: (each) => each.pattern === perfectAuthenticCadence,
  isEnding: (each) => each.cadence === "Authentic",
  isInterrupting: isHalf,
};

/**
 * A standing on the dominant follows a half cadence on a root-position V triad, the half cadence Caplin's definition requires (Cadence, p. 102),
 * and ends with that dominant restated as such a half cadence of the same key. It is supported by the dominant alone (glossary, p. 590),
 * so no other cadence of the key may end inside it that takes the dominant on to another harmony.
 * A contrapuntal cadence, such as V⁴₃–I, prolongs rather than confirms (pp. 142–143), so it may.
 */
function standingKind(
  hypotheses: ReadonlyMap<string, Hypothesis>,
): Postcadence {
  const isOnRootPositionTriad = (each: CadenceHypothesis) => {
    const goal = hypotheses.get(each.restsOn.at(-1) ?? "");
    return (
      each.cadence === "Half" &&
      goal?.kind === "Numeral" &&
      goal.bassMember === 0
    );
  };
  return {
    pattern: standingOnTheDominant,
    idPrefix: "standing-on-the-dominant",
    label: "Standing on the dominant",
    claim:
      "Music after the half cadence that prolongs its dominant, up to a half cadence of limited scope that restates it.",
    conditions: standingOnTheDominantConditions,
    isFollowed: isOnRootPositionTriad,
    isEnding: isOnRootPositionTriad,
    isInterrupting: (each) => !isHalf(each) && !isContrapuntalCadence(each, 0),
  };
}

/**
 * The units of the kind: from where a group ending with a cadence it follows ends, to the goal of each cadence of the kind that may end it,
 * in the same key and listed, whose goal begins within four measures, with no cadence of that key that may not end inside it ending between.
 * Those to a goal whose cadences have all settled have settled too, and are kept as they are.
 */
function unitsOf(
  kind: Postcadence,
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  {
    cadences,
    goals,
  }: Readonly<{ cadences: readonly CadenceHypothesis[]; goals: Goals }>,
): readonly GroupingHypothesis[] {
  const found = new Map<string, GroupingHypothesis>();
  const listedEndings = new Map<number, CadenceHypothesis[]>();
  for (const each of cadences)
    if (kind.isEnding(each) && isListed(hypotheses, each.id))
      listedEndings.set(each.goalStart, [
        ...(listedEndings.get(each.goalStart) ?? []),
        each,
      ]);
  const followed = cadences.filter(kind.isFollowed);
  for (const [goal, atGoal] of listedEndings)
    for (const cadence of followed) {
      if (cadence.goalStart >= goal) continue;
      const start = endOf(goals.get(cadence.goalStart) ?? [cadence]);
      if (
        start === undefined ||
        start >= goal ||
        measuresBetween(heard, start, goal) > LONGEST_IDEA
      )
        continue;
      const isInKey = (each: CadenceHypothesis) =>
        keyId(each.key) === keyId(cadence.key);
      const ending = atGoal.filter(isInKey);
      const id = `${kind.idPrefix}:${start}:${goal}`;
      const isInterrupted = cadences.some(
        (each) =>
          isInKey(each) &&
          kind.isInterrupting(each) &&
          each.goalStart >= start &&
          each.goalStart < goal,
      );
      if (ending.length === 0 || isInterrupted || found.has(id)) continue;
      found.set(id, unitOf(kind, { id, start, goal }, cadence, ending));
    }
  // A unit whose cadences are all settled, and live, has settled with them.
  const isSettledLive = (id: string) => {
    const each = hypotheses.get(id);
    return each !== undefined && isLive(each) && !isListed(hypotheses, id);
  };
  for (const each of ofKinds(hypotheses, ["CadencedGroup"]))
    if (
      each.kind === "CadencedGroup" &&
      each.pattern === kind.pattern &&
      isLive(each) &&
      !found.has(each.id) &&
      [...each.cadenceIds, each.follows ?? ""].every(isSettledLive)
    )
      found.set(each.id, each);
  return [...found.values()];
}

/** The unit of the kind after the cadence it follows, from the event to the goal of the cadences ending it. */
function unitOf(
  kind: Postcadence,
  { id, start, goal }: Readonly<{ id: string; start: number; goal: number }>,
  followed: CadenceHypothesis,
  ending: readonly CadenceHypothesis[],
): GroupingHypothesis {
  const end = endOf(ending);
  const cadenceIds = ending.map((each) => each.id);
  return {
    kind: "CadencedGroup",
    id,
    layer: "Phrase",
    label: kind.label,
    claim: kind.claim,
    pattern: kind.pattern,
    start,
    end,
    status: end === undefined ? "Open" : "Ended",
    fit: 1,
    restsOn: [...cadenceIds, followed.id],
    reasons: Object.values(kind.conditions).map((condition) => ({
      condition,
      isMet: true,
      noteIds: [],
    })),
    cadenceIds,
    goal,
    follows: followed.id,
  };
}
