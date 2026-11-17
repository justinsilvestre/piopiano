/**
 * Ranking the bass, chord, key, and phrase hypotheses taking part in the analysis, and finding those that rivals account for so much better
 * that they become unlikely. The layers built on them, such as Roman numerals, cadences, and periods, are built only from likely hypotheses.
 * An unlikely hypothesis is ranked again only once one of its conditions for reevaluation is met (see `reevaluation.ts`).
 * A hypothesis stays likely at the event it opens at, and while its span began less than a beat ago, so that its next notes have a say.
 * A phrase is the exception: it opens with its cadence already heard, and is found unlikely at once if it is.
 */

import type { Ranking } from "#state/harmonicAnalysis/analysis.ts";
import { detourOf } from "#state/harmonicAnalysis/detour.ts";
import {
  basslessCostAt,
  bassStage,
} from "#state/harmonicAnalysis/engine/bassCosts.ts";
import {
  type ChordHypothesis,
  type Hypothesis,
  isLive,
  type Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  chordlessCostAt,
  chordStage,
  keylessCostAt,
  keyStage,
  phraselessCostAt,
  phraseStage,
} from "#state/harmonicAnalysis/engine/hypothesisCosts.ts";
import {
  type KeyEvidence,
  noKeyEvidence,
} from "#state/harmonicAnalysis/engine/keyEvidence.ts";
import {
  leastOf,
  pathTables,
  shortfallsOf,
} from "#state/harmonicAnalysis/engine/pathShortfall.ts";
import type { Stage } from "#state/harmonicAnalysis/engine/pathStage.ts";
import {
  bestPath,
  pathThrough,
} from "#state/harmonicAnalysis/engine/pathTrace.ts";
import { resolutionCostAfter } from "#state/harmonicAnalysis/engine/resolutionCosts.ts";
import type { Heard } from "#state/harmonicAnalysis/observations/heard.ts";
import { beatLengthOf } from "#state/harmonicAnalysis/observations/metricWeight.ts";
import {
  phrase,
  phraseBegun,
} from "#state/harmonicAnalysis/patterns/cadence.ts";
import { chordId } from "#state/harmonicAnalysis/patterns/chord.ts";

/** How far behind the best path the best path through a hypothesis may fall before it becomes unlikely, in the units of `hypothesisCosts.ts`. */
const MARGINS = { Bass: 2, Chord: 2, Key: 6, Phrase: 2 } as const;

/** A shortfall this little past the margin is at the margin, since sums of fractions may differ in their last digits. */
const TOLERANCE = 1e-9;

export const unlikelyConditions = {
  Bass: "Another note suits the bass better here: one on a stronger beat, one lower, or one still sounding.",
  Chord:
    "Another way of dividing the music into chords leaves fewer notes outside its chords, changes chord on stronger beats, or lets a dominant go on to its tonic.",
  Key: "Another key, or another place to change key, suits the notes heard so far much better. A change of key counts for less until a cadence confirms it.",
  Phrase:
    "Another way of dividing the music into phrases gives phrases nearer four or eight measures long, with cadences on stronger beats, and starts a new phrase where the opening comes back after a cadence.",
} as const;

export type RankedKind = keyof typeof MARGINS;

/** Whether the hypothesis is unlikely because rival hypotheses account for the music much better, rather than through what it rests on. */
export function isOutranked(hypothesis: Hypothesis): boolean {
  const conditions: readonly string[] = Object.values(unlikelyConditions);
  return (
    hypothesis.status === "Unlikely" &&
    hypothesis.reasons.some((each) => conditions.includes(each.condition))
  );
}

/** The chord, key, or phrase hypotheses that become unlikely at the latest event, and how the likely ones rank. */
export function rankLayer(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  before: ReadonlyMap<string, Hypothesis>,
  kind: RankedKind,
  keyEvidence: KeyEvidence = noKeyEvidence,
): Readonly<{
  unlikely: readonly Hypothesis[];
  ranking: Ranking;
  /** Whether the hypothesis is likely at the event: whether the best path through it there falls behind the best path by no more than the layer's margin. */
  isLikelyAt: (id: string, event: number) => boolean;
  /** How far the best path that takes the hypothesis in at the event falls behind the best path of all; infinitely far where it cannot. */
  shortfallAt: (id: string, event: number) => number;
}> {
  const live = [...hypotheses.values()].filter(
    (each) => isRanked(each, kind) && isLive(each),
  );
  const decorations = decorationsByChord(hypotheses);
  const context = { decorations, hypotheses, keyEvidence };
  const tables = pathTables(
    live.map((each) => stageOf(heard, each, context)),
    heard.eventIndex,
    (event) =>
      gapCostAt(heard, event, kind) +
      (kind === "Key" ? keyEvidence.keylessChordCostAt(event) : 0),
  );
  const shortfalls = shortfallsOf(tables);
  // A phrase opens only once its cadence is heard, so it is weighed at once; any other hypothesis waits for the notes after it opens.
  const isUnlikely = (each: Hypothesis) =>
    (shortfalls.get(each.id) ?? 0) > MARGINS[kind] + TOLERANCE &&
    !(each.kind === "Key" && keyEvidence.isAwaitingProof(each)) &&
    (kind === "Phrase" || (before.has(each.id) && !isYoung(heard, each)));
  const reason: Reason = {
    condition: unlikelyConditions[kind],
    isMet: false,
    isFinding: true,
    noteIds: [],
  };
  const best = bestPath(tables);
  const indexOf = new Map(live.map((each, index) => [each.id, index]));
  const least = leastOf(tables);
  const shortfallAt = (id: string, event: number) => {
    const index = indexOf.get(id) ?? -1;
    const through =
      tables.forwardAt(event, index) + tables.backwardAt(event, index);
    return through - least;
  };
  const isLikelyAt = (id: string, event: number) =>
    shortfallAt(id, event) <= MARGINS[kind] + TOLERANCE;
  return {
    isLikelyAt,
    shortfallAt,
    unlikely: live
      .filter(isUnlikely)
      .map((each) => ({ ...each, status: "Unlikely", reasons: [reason] })),
    ranking: {
      best,
      alternatives: live
        .filter(
          (each) =>
            !isUnlikely(each) && !best.some((step) => step.id === each.id),
        )
        .map((each) => ({
          id: each.id,
          shortfall: shortfalls.get(each.id) ?? 0,
          detour: detourOf(best, pathThrough(tables, each.id)),
        }))
        .sort((first, second) => first.shortfall - second.shortfall),
      margin: MARGINS[kind],
    },
  };
}

/** Phrases are ranked as single phrases, heard to their cadence or under way: pairs, periods, and their parts are built from the phrases kept. */
export function isRanked(hypothesis: Hypothesis, kind: RankedKind): boolean {
  return (
    hypothesis.kind === kind &&
    (kind !== "Phrase" ||
      hypothesis.pattern === phrase ||
      hypothesis.pattern === phraseBegun)
  );
}

/** What the stages of a layer are worked out from besides the hypotheses of the layer themselves. */
type StageContext = Readonly<{
  decorations: ReadonlyMap<string, ReadonlySet<number>>;
  hypotheses: ReadonlyMap<string, Hypothesis>;
  keyEvidence: KeyEvidence;
}>;

function stageOf(
  heard: Heard,
  hypothesis: Hypothesis,
  { decorations, hypotheses, keyEvidence }: StageContext,
): Stage {
  if (hypothesis.kind === "Chord") {
    const stage = chordStage(
      heard,
      hypothesis,
      decorations.get(familyKey(hypothesis)) ?? new Set(),
    );
    return {
      ...stage,
      linkCostAfter: resolutionCostAfter(
        hypotheses,
        hypothesis,
        stage.entryCost,
      ),
    };
  }
  if (hypothesis.kind === "Bass") return bassStage(heard, hypothesis);
  if (hypothesis.kind === "Key")
    return keyStage(heard, hypothesis, keyEvidence);
  if (hypothesis.kind === "Phrase") return phraseStage(heard, hypothesis);
  throw new Error(`No ranking for ${hypothesis.kind}.`);
}

function gapCostAt(heard: Heard, event: number, kind: RankedKind): number {
  if (kind === "Bass") return basslessCostAt(heard, event);
  if (kind === "Chord") return chordlessCostAt(heard, event);
  if (kind === "Key") return keylessCostAt(heard, event);
  return phraselessCostAt();
}

function isYoung(heard: Heard, hypothesis: Hypothesis): boolean {
  const start = heard.events[hypothesis.start];
  if (start === undefined) return true;
  return heard.time - start.onset < beatLengthOf(start.timeSignature);
}

/**
 * The notes confirmed as embellishing tones, by the chord they rest on. A chord read with another ending decorates the same notes,
 * so the notes are kept by the chord and the event it begins at.
 */
function decorationsByChord(
  hypotheses: ReadonlyMap<string, Hypothesis>,
): ReadonlyMap<string, ReadonlySet<number>> {
  const found = new Map<string, Set<number>>();
  for (const each of hypotheses.values()) {
    if (each.kind !== "Embellishment" || each.status !== "Ended") continue;
    for (const id of each.restsOn) {
      const chord = hypotheses.get(id);
      if (chord?.kind !== "Chord") continue;
      const key = familyKey(chord);
      found.set(key, new Set([...(found.get(key) ?? []), each.noteId]));
    }
  }
  return found;
}

function familyKey(chord: ChordHypothesis): string {
  return `${chord.start}:${chordId(chord.chord)}`;
}

export const unlikelyBassCondition =
  "The note it takes for its bass is unlikely to be heard as the bass where it begins.";

/**
 * The live chords standing on readings of the bass that are all unlikely where the chord begins, made unlikely with them.
 * A bass reading may be likely at one event and not at a later one, as a bass heard on through a rest is, so each chord is weighed at its own start.
 */
export function chordsOverUnlikelyBasses(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  isBassLikelyAt: (id: string, event: number) => boolean,
): readonly Hypothesis[] {
  const reason: Reason = {
    condition: unlikelyBassCondition,
    isMet: false,
    isFinding: true,
    noteIds: [],
  };
  return [...hypotheses.values()].flatMap((each) => {
    if (each.kind !== "Chord" || !isLive(each)) return [];
    const basses = each.restsOn.filter(
      (id) => hypotheses.get(id)?.kind === "Bass",
    );
    return basses.length > 0 &&
      !basses.some((id) => isBassLikelyAt(id, each.start))
      ? [{ ...each, status: "Unlikely", reasons: [reason] }]
      : [];
  });
}
