/**
 * Whether the engine names an idea an expert labels as the idea itself, through a hypothesis of its own pattern, rather than only through its chord:
 * a cadential six-four as the six-four that embellishes the dominant (Burstein & Straus, p. 224; Kostka, Payne & Almén, p. 135),
 * and an applied chord as the tonicization of the chord it applies to (Burstein & Straus, p. 341; Kostka, Payne & Almén, p. 256).
 * The pattern is scored as an engine hypothesis, as chords and cadences are: offered while a hypothesis of it spans the moment and is live,
 * preferred where the engine's likeliest way of hearing takes it, set aside where only an unlikely or closed one spans the moment, and never offered.
 * A hypothesis dropped while still open has no end, so it spans the moment only if the engine followed it that far (`hasReached`).
 */
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  type Hypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  likeliestWayOfHearing,
  takes,
} from "#state/harmonicAnalysis/engine/wayOfHearing.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";
import { ofKindAt } from "./hypothesis-index.ts";
import { appliedKeyOf, type Idea } from "./idea-of-label.ts";
import type { PlacedLabel } from "./place-labels.ts";
import type { Offering } from "./reading-standing.ts";
import { isSameKey } from "./same-reading.ts";

export type PatternStanding =
  | "Preferred"
  | "Offered"
  | "SetAside"
  | "NeverOffered";

/** A snapshot, with the events up to which each hypothesis that is no longer live was followed. */
export type PatternReading = Pick<
  Snapshot,
  "hypotheses" | "likelihoods" | "rankings"
> &
  Readonly<{ hasReached?: Offering["hasReached"] }>;

/** Where the idea's own pattern stands at the event, or nothing for an idea the engine names only through its chord. */
export function patternStandingOf(
  idea: Idea,
  label: PlacedLabel,
  reading: PatternReading,
  event: number,
): PatternStanding | undefined {
  const isInstance = instanceTestOf(idea, label);
  if (isInstance === undefined) return undefined;
  const found = ofKindAt(
    reading.hypotheses,
    KINDS[idea] ?? "Key",
    event,
  ).filter(
    (each) =>
      isInstance(each) &&
      (isLive(each) ||
        each.end !== undefined ||
        (reading.hasReached?.(each, event) ?? true)),
  );
  const live = found.filter(isLive);
  const way = likeliestWayOfHearing(reading.rankings);
  if (live.some((each) => takes(way, reading.hypotheses, each.id)))
    return "Preferred";
  if (live.length > 0) return "Offered";
  return found.length > 0 ? "SetAside" : "NeverOffered";
}

const KINDS: Partial<Record<Idea, Hypothesis["kind"]>> = {
  CadentialSixFour: "EmbellishingChord",
  Applied: "Tonicization",
};

function instanceTestOf(
  idea: Idea,
  label: PlacedLabel,
): ((hypothesis: Hypothesis) => boolean) | undefined {
  switch (idea) {
    case "CadentialSixFour":
      return (each) =>
        each.kind === "EmbellishingChord" &&
        each.role === "Cadential" &&
        each.key !== undefined &&
        isSameKey(each.key, label.key);
    case "Applied": {
      const target = appliedKeyOf(label);
      return target === undefined
        ? undefined
        : (each) =>
            each.kind === "Tonicization" &&
            isSameKey(each.key, label.key) &&
            each.degree === degreeOf(target, label.key);
    }
    default:
      return undefined;
  }
}

const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];

/** The scale degree, from 1, of the tonic of the key applied to, counted by letter name from the expert's tonic, as the engine counts it. */
const degreeOf = (target: Key, key: Key) =>
  ((LETTERS.indexOf(target.tonic.letter) -
    LETTERS.indexOf(key.tonic.letter) +
    7) %
    7) +
  1;
