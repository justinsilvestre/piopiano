/**
 * Where an expert's reading of a moment stands among the engine's hypotheses in one snapshot: taken by the likeliest way of hearing,
 * held by a live hypothesis ranked behind, held only by a hypothesis set aside (closed or unlikely, or beyond its margin at the moment), or never opened.
 * A reading counts as offered where the analysis screen shows it at the moment.
 */
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  type Hypothesis,
  isChordReading,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  likeliestWayOfHearing,
  type WayOfHearing,
} from "#state/harmonicAnalysis/engine/wayOfHearing.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";
import type { ExpertChord } from "./chord-of-numeral.ts";
import { type Heard, heardAt } from "./heard-at.ts";
import { isSameKey, readsChordAs } from "./same-reading.ts";
import { isOutrankedThere, likelihoodAt } from "./shown-at.ts";

export type Standing =
  | "Preferred"
  | "RankedBehind"
  | "SetAside"
  | "NeverOpened";

/** The expert's key, or the expert's chord by root and triad quality, read in the expert's key. */
export type Target = Readonly<{
  layer: "Key" | "Chord";
  key: Key;
  chord: ExpertChord | undefined;
}>;

/** A snapshot with its likeliest way of hearing worked out. */
export type ReadingAt = Pick<
  Snapshot,
  "hypotheses" | "likelihoods" | "rankings"
> &
  Readonly<{ way: WayOfHearing }>;

/** Where the reading stands, the greatest likelihood at the moment of a hypothesis offering it (0 where none does), and what the likeliest way takes. */
export type StandingAt = Readonly<{
  standing: Standing;
  likelihood: number;
  heard: Heard;
}>;

export function readingAt(
  snapshot: Pick<Snapshot, "hypotheses" | "likelihoods" | "rankings">,
): ReadingAt {
  return { ...snapshot, way: likeliestWayOfHearing(snapshot.rankings) };
}

/**
 * Which hypotheses count as offering their reading, and over which events a hypothesis that does not counts as having held it.
 * `AS_HELD` takes the engine's hypotheses as they stand; `followed-offering.ts` corrects them for spans never brought up to date.
 */
export type Offering = Readonly<{
  isOffered: (hypothesis: Hypothesis) => boolean;
  hasReached: (hypothesis: Hypothesis, event: number) => boolean;
}>;

export const AS_HELD: Offering = { isOffered: isLive, hasReached: () => true };

export function standingOf(
  reading: ReadingAt,
  event: number,
  target: Target,
  offering: Offering = AS_HELD,
): StandingAt {
  const heard = heardAt(reading.hypotheses, reading.way, event);
  const holding = [...reading.hypotheses.values()].filter(
    (each) => spans(each, event) && holds(each, target),
  );
  const isShown = (each: Hypothesis) => !isOutrankedThere(reading, each, event);
  const live = holding.filter((each) => isLive(each) && isShown(each));
  const likelihood = Math.max(
    0,
    ...live.map((each) => likelihoodAt(reading, each, event)),
  );
  const standing = isPreferred(heard, target)
    ? "Preferred"
    : holding.some((each) => offering.isOffered(each) && isShown(each))
      ? "RankedBehind"
      : holding.some((each) => offering.hasReached(each, event))
        ? "SetAside"
        : "NeverOpened";
  return { standing, likelihood, heard };
}

/** Whether the likeliest way of hearing takes the target's key, or its chord. */
export function isPreferred(heard: Heard, target: Target): boolean {
  return target.layer === "Key"
    ? isSameKey(heard.key, target.key)
    : readsChordAs(heard.chord, heard.inversion, target);
}

/** Whether the hypothesis reads the music as the target does. */
export function holds(hypothesis: Hypothesis, target: Target): boolean {
  if (target.layer === "Key")
    return hypothesis.kind === "Key" && isSameKey(hypothesis.key, target.key);
  return (
    isChordReading(hypothesis) &&
    readsChordAs(hypothesis.chord, hypothesis.bassMember, target)
  );
}

/** Whether the hypothesis's span includes the event, whatever its status. */
export const spans = (hypothesis: Hypothesis, event: number) =>
  hypothesis.start <= event &&
  (hypothesis.end === undefined || event < hypothesis.end);
