/**
 * Tonicizations. One opens on an applied dominant or leading-tone chord, and is confirmed once the triad it leads to follows in the same key,
 * with or without a seventh.
 * It closes if a chord other than that triad follows.
 * An applied chord of V may reach V through a cadential six-four, since the six-four and the V after it together stand for V
 * (Kostka, Payne & Almén, pp. 261, 276 and 286; Burstein & Straus, p. 351). Until V arrives, such a tonicization waits on the six-four.
 */

import { numeralsOverChordsMeeting } from "#state/harmonicAnalysis/engine/collections/placeLookup.ts";
import type {
  ChordHypothesis,
  Hypothesis,
  NumeralHypothesis,
  Reason,
  TonicizationHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  cadentialSixFourId,
  sixFourReadingIds,
} from "#state/harmonicAnalysis/engine/layers/numerals/cadentialSixFourHypotheses.ts";
import {
  anchorsNear,
  changedRanges,
  rebuiltFrom,
} from "#state/harmonicAnalysis/engine/rebuilding.ts";
import {
  type Changes,
  near,
  ofKinds,
} from "#state/harmonicAnalysis/engine/revision.ts";
import type { Quality } from "#state/harmonicAnalysis/patterns/chord.ts";
import { keyId, keyName } from "#state/harmonicAnalysis/patterns/key.ts";
import {
  numeralConditions,
  tonicization,
} from "#state/harmonicAnalysis/patterns/numeral.ts";

/**
 * The chords a tonicization may reach: a major or minor triad, or that triad with a seventh added,
 * as an applied dominant may lead to V⁷ instead of V (Burstein & Straus, p. 351).
 */
const GOAL_QUALITIES: readonly Quality[] = [
  "Major",
  "Minor",
  "MajorSeventh",
  "DominantSeventh",
  "MinorSeventh",
];

export function derivedTonicizations(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  changes: Changes,
  latest: number,
): readonly TonicizationHypothesis[] {
  const ranges = changedRanges(
    changes,
    hypotheses,
    (each) =>
      each.kind === "Numeral" ||
      each.kind === "Chord" ||
      each.kind === "EmbellishingChord",
    latest,
  );
  const earlier = ofKinds(hypotheses, ["Tonicization"]).flatMap((each) =>
    each.kind === "Tonicization" ? [each] : [],
  );
  const reread = appliedOfChanged(earlier, changes);
  const numerals = [
    ...new Map(
      [
        ...near(hypotheses, ["Numeral"], ranges.merged, 1),
        ...[...reread].flatMap((id) => hypotheses.get(id) ?? []),
      ].map((each) => [each.id, each]),
    ).values(),
  ].flatMap((each) => (each.kind === "Numeral" && isLive(each) ? [each] : []));
  const chordOf = (numeral: NumeralHypothesis) =>
    hypotheses.get(numeral.chordId) as ChordHypothesis;
  const isNear = new Set([
    ...anchorsNear(numerals, changes, ranges),
    ...reread,
  ]);
  const found = new Map<string, TonicizationHypothesis>();
  for (const applied of numerals) {
    if (applied.numeral.kind !== "Applied" || !isNear.has(applied.id)) continue;
    const end = chordOf(applied).end;
    const goals =
      end === undefined
        ? []
        : // The goal may have settled, so it is looked up by place.
          numeralsOverChordsMeeting(hypotheses, end, end).filter(
            (each) =>
              keyId(each.key) === keyId(applied.key) &&
              each.numeral.kind === "Diatonic" &&
              each.numeral.degree === applied.numeral.degree &&
              chordOf(each).start === end &&
              GOAL_QUALITIES.includes(chordOf(each).chord.quality),
          );
    const sixFour =
      end === undefined ? undefined : delayingSixFour(hypotheses, applied, end);
    const isResolved =
      sixFour !== undefined &&
      sixFourReadingIds(hypotheses, sixFour).length < sixFour.restsOn.length;
    if (end !== undefined && goals.length === 0 && sixFour === undefined)
      continue;
    const hypothesis = opened(
      applied,
      isResolved ? [...goals, sixFour] : goals,
      isResolved || sixFour === undefined ? [] : [sixFour],
    );
    found.set(hypothesis.id, hypothesis);
  }
  return rebuiltFrom(found, earlier, (each) => each.restsOn[0], isNear);
}

/**
 * The applied chords of the tonicizations found before that rest on a hypothesis that changed,
 * since a six-four one awaits or a goal it reached may change far from its applied chord.
 */
function appliedOfChanged(
  earlier: readonly TonicizationHypothesis[],
  changes: Changes,
): ReadonlySet<string> {
  return new Set(
    earlier.flatMap((each) =>
      each.restsOn.some((id) => changes.has(id))
        ? each.restsOn.slice(0, 1)
        : [],
    ),
  );
}

/** The live cadential six-four, in the applied chord's key, that begins where an applied chord of V ends. */
function delayingSixFour(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  applied: NumeralHypothesis,
  end: number,
): Hypothesis | undefined {
  if (applied.numeral.degree !== 5) return undefined;
  const found = hypotheses.get(cadentialSixFourId(end, applied.key));
  return found !== undefined && isLive(found) ? found : undefined;
}

/** The tonicization reached from the applied chord, confirmed by its goals, or awaiting them, resting on what it awaits. */
function opened(
  applied: NumeralHypothesis,
  goals: readonly Hypothesis[],
  awaited: readonly Hypothesis[] = [],
): TonicizationHypothesis {
  const [goal] = goals;
  const target = applied.numeral.text.split("/")[1] ?? "";
  const reasons: readonly Reason[] = [
    {
      condition: numeralConditions.tonicizing,
      isMet: true,
      noteIds: [],
      via: applied.id,
    },
    {
      condition: numeralConditions.tonicized,
      isMet: goal !== undefined,
      noteIds: [],
      ...(goal === undefined ? { isPending: true } : { via: goal.id }),
    },
  ];
  return {
    kind: "Tonicization",
    id: `tonicization:${applied.id}`,
    layer: "Key",
    label: `${target} tonicized`,
    claim: `In ${keyName(applied.key)}, ${target} is treated for a moment as a tonic, reached from ${applied.numeral.text}.`,
    pattern: tonicization,
    start: applied.start,
    end: goal?.end,
    status: goal === undefined ? "Open" : goal.status,
    fit: goal === undefined ? 1 / 2 : 1,
    restsOn: [applied.id, ...[...goals, ...awaited].map((each) => each.id)],
    reasons,
    key: applied.key,
    degree: applied.numeral.degree,
  };
}
