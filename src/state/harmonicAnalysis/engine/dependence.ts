/**
 * How a hypothesis depends on the hypotheses it rests on, and what becomes of it when they fall.
 * A Roman numeral needs both its chord and its key. An embellishing tone needs at least one chord that it decorates,
 * a chord at least one reading of the bass that names its inversion, and a phrase at least one of the cadences heard at its goal.
 * A cadenced group needs at least one of the structural cadences at its goal and at least one of the phrases that end there.
 * A closing section needs one of the cadences it rests on, those at its goal and the perfect authentic cadence before it, which it is found from again whenever that cadence changes.
 * A key comes from the notes alone and rests on no other hypothesis.
 * A chord offered behind another whose rule hears it in the notes alone, as the harmony a lone line implies, is suggested by its leader and needs none of what it rests on.
 * A chord heard again over the same chord still sounding also needs at least one of the other chords that end where it begins,
 * since without one it only repeats the chord already sounding.
 * A cadential six-four needs at least one reading of its six-four and at least one of the dominants that resolve it,
 * and a tonicization its applied chord and at least one reading of the goal it reaches (see `groundGroupsOf`).
 * A key supports what rests on it only where it is heard at the place that asks about it (see `keyStanding.ts`).
 */

import type { Dependence } from "#state/harmonicAnalysis/analysis.ts";
import { beginningAtAny } from "#state/harmonicAnalysis/engine/collections/startIndex.ts";
import {
  type ChordHypothesis,
  type Hypothesis,
  isLive,
  type Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { phraseLabelOf } from "#state/harmonicAnalysis/engine/layers/cadences/cadenceStanding.ts";
import {
  type KeyStanding,
  keysByStatus,
} from "#state/harmonicAnalysis/engine/layers/keys/keyStanding.ts";
import {
  beginningAt,
  type Changes,
  type Revision,
} from "#state/harmonicAnalysis/engine/revision.ts";
import {
  cadencedGroup,
  isPostcadential,
  phrase,
} from "#state/harmonicAnalysis/patterns/cadence.ts";
import { chordId } from "#state/harmonicAnalysis/patterns/chord.ts";

export type { Dependence } from "#state/harmonicAnalysis/analysis.ts";

/**
 * How the hypothesis depends on its grounds, as the screen describes it. A cadential six-four or a tonicization is said to need all of them,
 * since it always needs its first chord, though one reading of each chord is enough (see `groundGroupsOf`, which the screen also reads).
 */
export function dependenceOf(hypothesis: Hypothesis): Dependence {
  if (hypothesis.kind === "Key") return "Suggested";
  if (hypothesis.kind === "Embellishment") return "Any";
  if (hypothesis.kind === "Chord")
    return hypothesis.behind?.standsOnItsOwn === true ? "Suggested" : "Any";
  if (hypothesis.kind === "Phrase" && hypothesis.pattern === phrase)
    return "Any";
  if (
    hypothesis.kind === "CadencedGroup" &&
    (hypothesis.pattern === cadencedGroup ||
      isPostcadential(hypothesis.pattern))
  )
    return "Any";
  return "All";
}

/**
 * The grounds a hypothesis needs, in groups: it needs at least one ground of every group.
 * One that needs all its grounds needs each of them on its own, one that needs any one of each kind needs a ground of each kind,
 * and one that its grounds only suggested needs none of them.
 * A cadential six-four needs at least one reading of its tonic six-four and at least one of the dominants that resolve it, a dominant heard from the six-four on being both,
 * since the six-four and the V after it together have a dominant function (Kostka, Payne & Almén, p. 135).
 * A tonicization likewise needs its applied chord, which begins where it begins, and one reading of its goal,
 * since one chord after the applied chord confirms it (Burstein & Straus, p. 341).
 * Either group may hold rival readings of one chord, such as a six-four read as ending in different places.
 */
export function groundGroupsOf<Ground extends Hypothesis>(
  hypothesis: Hypothesis,
  grounds: readonly Ground[],
): readonly (readonly Ground[])[] {
  const dependence = dependenceOf(hypothesis);
  if (dependence === "Suggested") return [];
  if (isCadentialSixFour(hypothesis))
    return cadentialGroupsOf(hypothesis, grounds);
  if (hypothesis.kind === "Cadence")
    return cadenceGroupsOf(hypothesis, grounds);
  if (dependence === "All" && hypothesis.kind !== "Tonicization")
    return grounds.map((each) => [each]);
  const groupOf = (ground: Ground) =>
    dependence === "Any" ? ground.kind : ground.start === hypothesis.start;
  return [...new Set(grounds.map(groupOf))].map((group) =>
    grounds.filter((each) => groupOf(each) === group),
  );
}

/**
 * A cadence's grounds by role: the readings of the chord before its goal, and its goal. Each kind of cadence is defined by two chords,
 * a first chord and the second it moves to (Kostka, Payne & Almén, p. 149), so one reading of the chord before the goal is enough:
 * the readings it rests on all end where the goal begins, and differ only in where that chord begins or which chord it is.
 * A group with nothing in it is left out, as for a half cadence, which rests on its goal alone.
 */
function cadenceGroupsOf<Ground extends Hypothesis>(
  cadence: Hypothesis,
  grounds: readonly Ground[],
): readonly (readonly Ground[])[] {
  const goalId = cadence.restsOn.at(-1);
  const isGoal = (ground: Ground) => ground.id === goalId;
  return [
    grounds.filter((each) => !isGoal(each)),
    grounds.filter(isGoal),
  ].filter((group) => group.length > 0);
}

function isCadentialSixFour(hypothesis: Hypothesis): boolean {
  return (
    hypothesis.kind === "EmbellishingChord" && hypothesis.role === "Cadential"
  );
}

/**
 * A cadential six-four's grounds by role: its readings of the six-four, and the dominants that resolve it.
 * A dominant heard from the six-four on, with the six-four's notes as its embellishing tones, is both, so it is in each group.
 * A group with nothing in it is left out, as for a six-four not yet resolved.
 */
function cadentialGroupsOf<Ground extends Hypothesis>(
  hypothesis: Hypothesis,
  grounds: readonly Ground[],
): readonly (readonly Ground[])[] {
  const isAtStart = (ground: Ground) => ground.start === hypothesis.start;
  const isSpanning = (ground: Ground) =>
    isAtStart(ground) &&
    ground.kind === "Numeral" &&
    ground.numeral.degree === 5 &&
    ground.bassMember === 0;
  const sixFours = grounds.filter(isAtStart);
  const dominants = grounds.filter(
    (each) => !isAtStart(each) || isSpanning(each),
  );
  return [sixFours, dominants].filter((group) => group.length > 0);
}

export const dependenceConditions = {
  Unlikely: "What it rests on has become unlikely.",
  Closed: "What it rests on can no longer hold.",
} as const;

/**
 * The hypothesis set aside because a key it rests on is not heard where it begins, as `withoutSupport` sets it aside,
 * for a builder that finds it again there.
 */
export function setAsideWithKey<Built extends Hypothesis>(
  hypothesis: Built,
): Built {
  return {
    ...hypothesis,
    status: "Unlikely",
    reasons: [lossOf("Unlikely")],
  };
}

/** Whether the hypothesis with the id is known and live. */
export function isKnownLive(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  id: string,
): boolean {
  const known = hypotheses.get(id);
  return known !== undefined && isLive(known);
}

function lossOf(status: keyof typeof dependenceConditions): Reason {
  return {
    condition: dependenceConditions[status],
    isMet: false,
    isFinding: true,
    noteIds: [],
  };
}

/**
 * The live hypotheses that have lost what they rest on, unlikely where what they lost is unlikely or a key set aside where they begin, and closed otherwise.
 * Only the hypotheses that changed and those resting on them are looked at, on the understanding that before they changed,
 * nothing live had lost what it rests on. A hypothesis that falls this way can take others down with it, so the search follows it to them.
 */
export function withoutSupport(
  hypotheses: Revision,
  changes: Changes,
  isKeySupporting: KeyStanding["supports"] = keysByStatus.supports,
): readonly Hypothesis[] {
  const current = new Map<string, Hypothesis>();
  const get = (id: string) => current.get(id) ?? hypotheses.get(id);
  const waiting = new Set<string>();
  const wake = (id: string, earlier?: Hypothesis) => {
    waiting.add(id);
    for (const version of [get(id), earlier])
      for (const each of dependentsOf(hypotheses, id, version))
        waiting.add(each);
  };
  for (const [id, earlier] of changes) wake(id, earlier);
  const fallen: Hypothesis[] = [];
  for (const id of waiting) {
    waiting.delete(id);
    const hypothesis = get(id);
    if (hypothesis === undefined) continue;
    const status = statusAfterLoss(
      get,
      hypotheses,
      hypothesis,
      isKeySupporting,
    );
    if (status === undefined) continue;
    // A cadence keeps the label the phrases gave it, so that it has it again if it comes back.
    const label = phraseLabelOf(hypothesis);
    const after = {
      ...hypothesis,
      status,
      reasons: [lossOf(status), ...(label === undefined ? [] : [label])],
    };
    current.set(id, after);
    fallen.push(after);
    wake(id);
  }
  return fallen;
}

/**
 * The hypotheses resting on the given one, with, for a chord, the embellishing tones of its chords read with other endings.
 * The version given says which chords those are.
 */
function dependentsOf(
  hypotheses: Revision,
  id: string,
  chord: Hypothesis | undefined,
): readonly string[] {
  const named = hypotheses.dependentsOf(id);
  if (chord?.kind !== "Chord") return named;
  return [
    ...named,
    ...familyOf(
      beginningAt(hypotheses, "Chord", [chord.start]).flatMap((each) =>
        each.kind === "Chord" ? [each] : [],
      ),
      chord,
    ).flatMap((each) =>
      [...hypotheses.dependentsOf(each.id)].filter(
        (dependent) => hypotheses.get(dependent)?.kind === "Embellishment",
      ),
    ),
  ];
}

function statusAfterLoss(
  get: (id: string) => Hypothesis | undefined,
  hypotheses: Revision,
  hypothesis: Hypothesis,
  isKeySupporting: KeyStanding["supports"],
): "Unlikely" | "Closed" | undefined {
  const dependence = dependenceOf(hypothesis);
  if (!isLive(hypothesis) || dependence === "Suggested") return undefined;
  const supports = supportsAmong(
    get,
    () =>
      chordsBeginningWith(hypotheses, hypothesis).map(
        (each) => get(each.id) ?? each,
      ),
    hypothesis,
  );
  const stands = (each: Hypothesis) =>
    each.kind === "Key" ? isKeySupporting(hypothesis, each) : isLive(each);
  const isLost = groundGroupsOf(hypothesis, supports).some((group) =>
    group.every((each) => !stands(each)),
  );
  if (!isLost) return undefined;
  const lost = supports.filter((each) => !stands(each));
  return lost.some((each) => each.status === "Unlikely" || isLive(each))
    ? "Unlikely"
    : "Closed";
}

/**
 * The hypotheses the given one rests on. An embellishing tone also rests on its chords read with other endings that reach its note,
 * since such a hypothesis still holds the note as a decoration.
 */
export function supportsOf(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  hypothesis: Hypothesis,
): readonly Hypothesis[] {
  return supportsAmong(
    (id) => hypotheses.get(id),
    () => chordsBeginningWith(hypotheses, hypothesis),
    hypothesis,
  );
}

/** The chords, settled or not, that begin where the chords the hypothesis rests on do: those `supportsAmong` reads. */
export function chordsBeginningWith(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  hypothesis: Hypothesis,
): readonly Hypothesis[] {
  const starts = hypothesis.restsOn.flatMap((id) => {
    const each = hypotheses.get(id);
    return each?.kind === "Chord" ? [each.start] : [];
  });
  return starts.length === 0 ? [] : beginningAt(hypotheses, "Chord", starts);
}

/** The hypotheses the given one rests on, as `supportsOf` gives them, looked up by id and among the chords given. */
export function supportsAmong(
  get: (id: string) => Hypothesis | undefined,
  chordsOf: () => readonly Hypothesis[],
  hypothesis: Hypothesis,
): readonly Hypothesis[] {
  const named = hypothesis.restsOn.flatMap((id) => get(id) ?? []);
  if (hypothesis.kind !== "Embellishment") return named;
  const own = named.flatMap((each) => (each.kind === "Chord" ? [each] : []));
  // A chord read as ending before the note holds no decoration there.
  const reaches = (chord: Hypothesis) =>
    chord.end === undefined || chord.end > hypothesis.start;
  return [
    ...named,
    ...beginningAtAny(
      chordsOf(),
      own.map((chord) => chord.start),
    ).filter(
      (each) =>
        each.kind === "Chord" &&
        !hypothesis.restsOn.includes(each.id) &&
        reaches(each) &&
        own.some((chord) => familyOf([each], chord).length > 0),
    ),
  ];
}

/** The other chords that begin where the given one does with the same chord: the same reading with other endings. */
function familyOf(
  chords: readonly ChordHypothesis[],
  chord: ChordHypothesis,
): readonly ChordHypothesis[] {
  return chords.filter(
    (each) =>
      each.id !== chord.id &&
      each.start === chord.start &&
      chordId(each.chord) === chordId(chord.chord),
  );
}
