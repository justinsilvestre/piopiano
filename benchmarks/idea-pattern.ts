/**
 * Whether the engine names an idea an expert labels as the idea itself, through a hypothesis of its own pattern, rather than only through its chord:
 * a cadential six-four as the six-four that embellishes the dominant (Burstein & Straus, p. 224; Kostka, Payne & Almén, p. 135),
 * and an applied chord as the tonicization of the chord it applies to (Burstein & Straus, p. 341; Kostka, Payne & Almén, p. 256).
 * A pattern counts as named where the analysis screen shows it, and as most likely where its likelihood is the greatest.
 * The screen shows a live hypothesis of the Key layer, such as a tonicization, wherever it holds; in the row of Roman numerals and functions,
 * where the cadential six-four is, it shows only what the likeliest way of hearing takes, and the others are held but not shown.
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
import { isSameKey } from "./same-reading.ts";

export type PatternStanding =
  | "MostLikely"
  | "Named"
  | "Hidden"
  | "SetAside"
  | "NeverNamed";

type Reading = Pick<Snapshot, "hypotheses" | "likelihoods" | "rankings">;

/** Where the idea's own pattern stands at the event, or nothing for an idea the engine names only through its chord. */
export function patternStandingOf(
  idea: Idea,
  label: PlacedLabel,
  reading: Reading,
  event: number,
): PatternStanding | undefined {
  const isInstance = instanceTestOf(idea, label);
  if (isInstance === undefined) return undefined;
  const found = ofKindAt(
    reading.hypotheses,
    KINDS[idea] ?? "Key",
    event,
  ).filter(isInstance);
  const live = found.filter(isLive);
  const shown = live.filter(isShownTest(reading));
  if (shown.some((each) => (reading.likelihoods.get(each.id) ?? 0) >= 1 - 1e-6))
    return "MostLikely";
  if (shown.length > 0) return "Named";
  if (live.length > 0) return "Hidden";
  return found.length > 0 ? "SetAside" : "NeverNamed";
}

/** Whether the screen shows a live hypothesis: in the row of functions, only where the likeliest way of hearing takes it. */
function isShownTest(reading: Reading) {
  const way = likeliestWayOfHearing(reading.rankings);
  return (hypothesis: Hypothesis) =>
    hypothesis.layer !== "Function" ||
    takes(way, reading.hypotheses, hypothesis.id);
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
      const target = appliedKeyOf({
        ...label,
        numeral: withFiguresJoined(label.numeral),
      });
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

/** The numeral with a figure written with a slash, as the 4/3 of V4/3, written without it, so that a slash names only a chord applied to. */
const withFiguresJoined = (numeral: string) =>
  numeral.replace(/(\d)\/(\d)/g, "$1$2");

const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];

/** The scale degree, from 1, of the tonic of the key applied to, counted by letter name from the expert's tonic, as the engine counts it. */
const degreeOf = (target: Key, key: Key) =>
  ((LETTERS.indexOf(target.tonic.letter) -
    LETTERS.indexOf(key.tonic.letter) +
    7) %
    7) +
  1;
