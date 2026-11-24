/**
 * The reasons the changes list gives for a reading that no longer holds, naming what changed.
 * Where the analysis says only that what a reading was read from no longer gives it, or that its key no longer holds where its key in fact does,
 * the list names the reading it rested on that changed, or the new position of its chord over the bass.
 */
import {
  type Analysis,
  type Evidence,
  groundIdsAt,
  type Hypothesis,
  hypothesisOf,
  type RevisionKind,
} from "#state/harmonicAnalysis/analysis.ts";
import { beliefIn, changesAt } from "#state/harmonicAnalysis/belief.ts";
import { noLongerGiven } from "#state/harmonicAnalysis/engine/rebuilding.ts";
import { labelShown, layerName } from "#state/harmonicAnalysis/wording.ts";

/** The analysis's sentence for a Roman numeral whose key it no longer hears where the numeral's chord sounds. */
const KEY_GONE = /^The music here is no longer heard in .+\.$/;

/**
 * The evidence for an event's change to a reading, with each general sentence about why it no longer holds replaced by what changed at the event, where that can be found.
 */
export function closingReasonsNamed(
  analysis: Analysis,
  eventIndex: number,
  hypothesis: Hypothesis,
  evidence: readonly Evidence[],
): readonly Evidence[] {
  return evidence.map((each) => {
    if (each.kind !== "Finding") return each;
    const named =
      each.finding === noLongerGiven.condition
        ? groundChanged(analysis, eventIndex, hypothesis.id)
        : KEY_GONE.test(each.finding)
          ? inversionChanged(analysis, eventIndex, hypothesis.id)
          : undefined;
    return named === undefined ? each : { ...each, finding: named };
  });
}

/**
 * A sentence naming the reading the given one rested on before the event that no longer holds after it,
 * or else one whose stretch or meaning the event changed.
 */
function groundChanged(
  analysis: Analysis,
  eventIndex: number,
  id: string,
): string | undefined {
  const grounds = groundIdsAt(analysis, eventIndex - 1, id).flatMap(
    (groundId) => hypothesisOf(analysis, groundId) ?? [],
  );
  const isGone = (ground: Hypothesis) =>
    beliefIn(analysis, ground.id, eventIndex)?.standing !== "Live";
  const gone = grounds.find(isGone);
  if (gone !== undefined)
    return `It rested on ${quoted(gone)}, which no longer holds.`;
  const revisions = changesAt(analysis, eventIndex).flatMap((change) => {
    const words = GROUND_CHANGE_WORDS[change.revision.kind];
    const ground = grounds.find((each) => each.id === change.hypothesis.id);
    return ground && words ? [{ ground, words }] : [];
  });
  const [revised] = revisions;
  return revised && `It rested on ${quoted(revised.ground)}, ${revised.words}.`;
}

/** What a change to a reading's ground did, in words, for the kinds of change that alter what the ground covers or how it is heard. */
const GROUND_CHANGE_WORDS: Partial<Record<RevisionKind, string>> = {
  Boundary: "which ends here",
  Resegmentation: "which now covers other notes",
  Reclassification: "which is now heard differently",
  Recontextualization: "which is now heard differently",
};

/**
 * A sentence naming the new Roman numeral of the same chord in the same key, where the event replaced the given numeral by one over another member of its chord in the bass
 * and the key still holds where the numeral began: a numeral the event revised, of the same chord in the same key, that now covers where the given one began.
 */
function inversionChanged(
  analysis: Analysis,
  eventIndex: number,
  id: string,
): string | undefined {
  const grounds = groundIdsAt(analysis, eventIndex - 1, id);
  const start = beliefIn(analysis, id, eventIndex - 1)?.span.start;
  const key = grounds.find(
    (groundId) => hypothesisOf(analysis, groundId)?.layer === "Key",
  );
  const keyBelief =
    key === undefined ? undefined : beliefIn(analysis, key, eventIndex);
  const isKeyHeld =
    start !== undefined &&
    keyBelief?.standing === "Live" &&
    keyBelief.span.start <= start &&
    (keyBelief.span.end === undefined || keyBelief.span.end > start);
  if (!isKeyHeld) return undefined;
  const chordAndKey = grounds.filter((groundId) =>
    ["Harmony", "Key"].includes(hypothesisOf(analysis, groundId)?.layer ?? ""),
  );
  const isOverStart = (other: string) => {
    const belief = beliefIn(analysis, other, eventIndex);
    return (
      belief?.standing === "Live" &&
      belief.span.start <= start &&
      (belief.span.end === undefined || belief.span.end > start)
    );
  };
  const replacement = changesAt(analysis, eventIndex).find(
    ({ hypothesis }) =>
      hypothesis.id !== id &&
      hypothesis.layer === "Function" &&
      chordAndKey.every((ground) =>
        groundIdsAt(analysis, eventIndex, hypothesis.id).includes(ground),
      ) &&
      isOverStart(hypothesis.id),
  );
  return (
    replacement &&
    `Its chord is now heard over another note in the bass, as ${labelShown(replacement.hypothesis)}.`
  );
}

/** A reading named for a sentence: its label in quotation marks, and its row. */
function quoted(hypothesis: Hypothesis): string {
  return `“${labelShown(hypothesis)}” on the ${layerName(hypothesis.layer)} row`;
}
