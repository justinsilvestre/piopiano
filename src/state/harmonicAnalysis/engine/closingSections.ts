/**
 * Closing sections, the postcadential units at the level of cadenced groups. After an authentic cadence closes a group,
 * the music that prolongs its tonic is postcadential: a closing section of one or more codettas, each from a single chord to a four-measure phrase,
 * which often have cadential content but no cadential function (Caplin, Cadence, pp. 38–39). A codetta follows a perfect authentic cadence (glossary, p. 584).
 * A cadence that ends a codetta closes only within the codetta's limited scope, not the theme before it (p. 39).
 */
import { closingSectionConditions } from "#state/harmonicAnalysis/engine/groupingLevels.ts";
import type {
  CadenceHypothesis,
  GroupingHypothesis,
  Hypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { measuresBetween } from "#state/harmonicAnalysis/engine/phraseLength.ts";
import {
  endOf,
  type Goals,
} from "#state/harmonicAnalysis/engine/phraseStarts.ts";
import { isListed, ofKinds } from "#state/harmonicAnalysis/engine/revision.ts";
import type { Heard } from "#state/harmonicAnalysis/observations/heard.ts";
import {
  closingSection,
  perfectAuthenticCadence,
} from "#state/harmonicAnalysis/patterns/cadence.ts";
import { keyId } from "#state/harmonicAnalysis/patterns/key.ts";

/** How many measures a closing section's codetta may span at most, counting the measure its goal begins in (Caplin, Cadence, glossary, p. 584). */
const LONGEST_CODETTA = 4;

/**
 * The closing sections the cadences give: from where a group ending with a perfect authentic cadence ends, to each authentic cadence in that cadence's key
 * whose goal begins within four measures, with no half cadence of that key ending between, since a closing section prolongs the tonic the cadence reached
 * (Caplin, Cadence, pp. 38–39; glossary, p. 584). Those to a goal whose cadences have all settled have settled too, and are kept as they are.
 */
export function closingSections(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  cadences: readonly CadenceHypothesis[],
  goals: Goals,
): readonly GroupingHypothesis[] {
  const found = new Map<string, GroupingHypothesis>();
  const listedEndings = new Map<number, CadenceHypothesis[]>();
  for (const each of cadences)
    if (each.cadence === "Authentic" && isListed(hypotheses, each.id))
      listedEndings.set(each.goalStart, [
        ...(listedEndings.get(each.goalStart) ?? []),
        each,
      ]);
  const perfects = cadences.filter(
    (each) => each.pattern === perfectAuthenticCadence,
  );
  const halves = cadences.filter(
    (each) => each.cadence === "Half" || each.cadence === "Phrygian",
  );
  for (const [goal, atGoal] of listedEndings)
    for (const perfect of perfects) {
      if (perfect.goalStart >= goal) continue;
      const start = endOf(goals.get(perfect.goalStart) ?? [perfect]);
      if (
        start === undefined ||
        start >= goal ||
        measuresBetween(heard, start, goal) > LONGEST_CODETTA
      )
        continue;
      const isInKey = (each: CadenceHypothesis) =>
        keyId(each.key) === keyId(perfect.key);
      const ending = atGoal.filter(isInKey);
      const id = `${CLOSING_SECTION_PREFIX}:${start}:${goal}`;
      const isHalfInside = halves.some(
        (each) =>
          isInKey(each) && each.goalStart >= start && each.goalStart < goal,
      );
      if (ending.length === 0 || isHalfInside || found.has(id)) continue;
      found.set(id, closingSectionOf({ id, start, goal }, perfect, ending));
    }
  // A closing section whose cadences are all settled, and live, has settled with them.
  const isSettledLive = (id: string) => {
    const each = hypotheses.get(id);
    return each !== undefined && isLive(each) && !isListed(hypotheses, id);
  };
  for (const each of ofKinds(hypotheses, ["CadencedGroup"]))
    if (
      each.kind === "CadencedGroup" &&
      each.pattern === closingSection &&
      isLive(each) &&
      !found.has(each.id) &&
      [...each.cadenceIds, each.follows ?? ""].every(isSettledLive)
    )
      found.set(each.id, each);
  return [...found.values()];
}

const CLOSING_SECTION_PREFIX = "closing-section";

/** The closing section after the perfect authentic cadence, from the event to the goal of the authentic cadences ending it. */
function closingSectionOf(
  { id, start, goal }: Readonly<{ id: string; start: number; goal: number }>,
  perfect: CadenceHypothesis,
  ending: readonly CadenceHypothesis[],
): GroupingHypothesis {
  const end = endOf(ending);
  const cadenceIds = ending.map((each) => each.id);
  return {
    kind: "CadencedGroup",
    id,
    layer: "Phrase",
    label: "Closing section",
    claim:
      "Music after the perfect authentic cadence that prolongs its tonic, up to an authentic cadence of limited scope.",
    pattern: closingSection,
    start,
    end,
    status: end === undefined ? "Open" : "Ended",
    fit: 1,
    restsOn: [...cadenceIds, perfect.id],
    reasons: Object.values(closingSectionConditions).map((condition) => ({
      condition,
      isMet: true,
      noteIds: [],
    })),
    cadenceIds,
    goal,
    follows: perfect.id,
  };
}
