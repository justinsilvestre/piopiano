/**
 * A way of hearing the passage: one path through the hypotheses of each ranked layer, each hypothesis taken for a stretch of events.
 * The likeliest way takes the best path in every layer. A rival way takes, in one layer, the best path through a hypothesis off the best path.
 * Tension and expectation are always worked out under a way of hearing, never for the passage as such.
 */
import type { Ranking, Segment } from "#state/harmonicAnalysis/analysis.ts";
import { pathWithDetour } from "#state/harmonicAnalysis/detour.ts";
import { groundGroupsOf } from "#state/harmonicAnalysis/engine/dependence.ts";
import {
  type EmbellishmentHypothesis,
  type Hypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  isRanked,
  type RankedKind,
} from "#state/harmonicAnalysis/engine/ranking/ranking.ts";
import {
  phrase,
  phraseBegun,
} from "#state/harmonicAnalysis/patterns/cadence.ts";
import { chordId } from "#state/harmonicAnalysis/patterns/chord.ts";
import { keyId } from "#state/harmonicAnalysis/patterns/key.ts";

export type WayOfHearing = Readonly<
  Partial<Record<RankedKind, readonly Segment[]>>
>;

type Rankings = Readonly<Partial<Record<RankedKind, Ranking>>>;

type Hypotheses = ReadonlyMap<string, Hypothesis>;

const RANKED_KINDS: readonly RankedKind[] = ["Bass", "Chord", "Key", "Phrase"];

export function likeliestWayOfHearing(rankings: Rankings): WayOfHearing {
  return Object.fromEntries(
    RANKED_KINDS.map((kind) => [kind, rankings[kind]?.best ?? []]),
  );
}

/**
 * The likeliest way of hearing that takes the hypothesis with the given id, where the hypothesis is ranked and still likely:
 * the best path through it in its own layer, and the best path in every other.
 */
export function wayOfHearingThrough(
  rankings: Rankings,
  id: string,
): WayOfHearing | undefined {
  const likeliest = likeliestWayOfHearing(rankings);
  for (const kind of RANKED_KINDS) {
    if (likeliest[kind]?.some((each) => each.id === id)) return likeliest;
    const rival = rankings[kind]?.alternatives.find((each) => each.id === id);
    if (rival !== undefined)
      return {
        ...likeliest,
        [kind]: pathWithDetour(likeliest[kind] ?? [], rival.detour),
      };
  }
  return undefined;
}

/** The hypothesis of the ranked layer that the way of hearing takes at the event. */
export function segmentAt(
  way: WayOfHearing,
  kind: RankedKind,
  event: number,
): Segment | undefined {
  return way[kind]?.find((each) => each.from <= event && event < each.to);
}

/**
 * Whether the way of hearing takes the hypothesis at the event. A ranked hypothesis is taken where its layer's path holds it,
 * and a phrase under way also where the path holds the same phrase heard to its cadence.
 * A Roman numeral is taken within its span, over the stretch of its chord with its inversion, where its chord is and the key taken there is its key.
 * Any other hypothesis is taken wherever the way of hearing takes what it rests on (see `takes`).
 */
export function takesAt(
  way: WayOfHearing,
  hypotheses: Hypotheses,
  id: string,
  event: number,
): boolean {
  const hypothesis = hypotheses.get(id);
  if (hypothesis === undefined) return false;
  if (isOnAPath(hypothesis)) {
    const taken = segmentAt(way, hypothesis.kind, event)?.id;
    return taken === id || isHeardOnAs(hypothesis, hypotheses.get(taken ?? ""));
  }
  if (hypothesis.kind !== "Numeral") return takes(way, hypotheses, id);
  const key = hypotheses.get(segmentAt(way, "Key", event)?.id ?? "");
  return (
    hypothesis.start <= event &&
    (hypothesis.end === undefined || event < hypothesis.end) &&
    takesAt(way, hypotheses, hypothesis.chordId, event) &&
    key?.kind === "Key" &&
    keyId(key.key) === keyId(hypothesis.key)
  );
}

/**
 * Whether the way of hearing takes the hypothesis anywhere.
 * A hypothesis that is not ranked is taken while it is live and the way of hearing takes what it rests on.
 */
export function takes(
  way: WayOfHearing,
  hypotheses: Hypotheses,
  id: string,
): boolean {
  const hypothesis = hypotheses.get(id);
  if (hypothesis === undefined) return false;
  if (isOnAPath(hypothesis))
    return way[hypothesis.kind]?.some((each) => each.id === id) ?? false;
  if (!isLive(hypothesis)) return false;
  if (hypothesis.kind === "Numeral")
    return takesAt(way, hypotheses, id, hypothesis.start);
  return takesGroundsOf(way, hypotheses, hypothesis);
}

/**
 * Whether the way of hearing takes what a hypothesis that is not ranked rests on, whether or not the hypothesis is still live:
 * at least one ground of each group of grounds it needs one of (see `groundGroupsOf`).
 * An embellishing tone needs the chord taken at its note to be one it decorates, whichever ending that chord is read with.
 */
export function takesGroundsOf(
  way: WayOfHearing,
  hypotheses: Hypotheses,
  hypothesis: Hypothesis,
): boolean {
  if (hypothesis.kind === "Embellishment")
    return decoratesChordTaken(way, hypotheses, hypothesis);
  const grounds = hypothesis.restsOn.flatMap((id) => hypotheses.get(id) ?? []);
  return groundGroupsOf(hypothesis, grounds).every((group) =>
    group.some((ground) => takes(way, hypotheses, ground.id)),
  );
}

/** Whether the first hypothesis is a phrase under way and the second the same phrase, from the same start, heard to its cadence. */
function isHeardOnAs(
  hypothesis: Hypothesis,
  taken: Hypothesis | undefined,
): boolean {
  return (
    hypothesis.pattern === phraseBegun &&
    taken?.pattern === phrase &&
    taken.start === hypothesis.start
  );
}

function decoratesChordTaken(
  way: WayOfHearing,
  hypotheses: Hypotheses,
  embellishment: EmbellishmentHypothesis,
): boolean {
  const taken = hypotheses.get(
    segmentAt(way, "Chord", embellishment.start)?.id ?? "",
  );
  return (
    taken?.kind === "Chord" &&
    embellishment.restsOn.some((id) => {
      const chord = hypotheses.get(id);
      return (
        chord?.kind === "Chord" &&
        chord.start === taken.start &&
        chordId(chord.chord) === chordId(taken.chord)
      );
    })
  );
}

function isOnAPath(
  hypothesis: Hypothesis,
): hypothesis is Extract<Hypothesis, { kind: RankedKind }> {
  return RANKED_KINDS.some((kind) => isRanked(hypothesis, kind));
}
