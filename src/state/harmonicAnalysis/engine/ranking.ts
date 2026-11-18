/**
 * Ranking the bass, chord, key, and phrase hypotheses taking part in the analysis, and finding those that rivals account for so much better
 * that they become unlikely. The layers built on them, such as Roman numerals, cadences, and periods, are built only from likely hypotheses.
 * An unlikely hypothesis is ranked again only once one of its conditions for reevaluation is met (see `reevaluation.ts`).
 * A hypothesis stays likely at the event it opens at, and while its span began less than a beat ago, so that its next notes have a say.
 * A phrase is the exception: it opens with its cadence already heard, and is found unlikely at once if it is.
 */

import type {
  Ranking,
  Segment,
  ShortfallRun,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  basslessCostAt,
  bassStage,
} from "#state/harmonicAnalysis/engine/bassCosts.ts";
import { heldKeysByPlace } from "#state/harmonicAnalysis/engine/heldKeysByPlace.ts";
import { isBeyondHindsight } from "#state/harmonicAnalysis/engine/hindsight.ts";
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
import type { PathStart } from "#state/harmonicAnalysis/engine/pathCosts.ts";
import {
  leastOf,
  type PathTables,
  pathStartAt,
  pathTables,
  shortfallsOf,
} from "#state/harmonicAnalysis/engine/pathShortfall.ts";
import type { Stage } from "#state/harmonicAnalysis/engine/pathStage.ts";
import {
  bestPath,
  pathThrough,
} from "#state/harmonicAnalysis/engine/pathTrace.ts";
import { resolutionCostsAmong } from "#state/harmonicAnalysis/engine/resolutionCosts.ts";
import {
  dependentsOf,
  meeting,
  ofKinds,
} from "#state/harmonicAnalysis/engine/revision.ts";
import {
  joinedKeyPlaces,
  noSettledKeyPlaces,
  type SettledKeyPlaces,
  settledKeyPlacesBefore,
  settledLeastShortfall,
  settledShortfallAt,
} from "#state/harmonicAnalysis/engine/settledKeyPlaces.ts";
import {
  clippedBefore,
  detourAfter,
  joinedPaths,
} from "#state/harmonicAnalysis/engine/settledPath.ts";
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
  return (
    hypothesis.status === "Unlikely" &&
    hypothesis.reasons.some((each) => OUTRANKING.has(each.condition))
  );
}

const OUTRANKING: ReadonlySet<string> = new Set(
  Object.values(unlikelyConditions),
);

/**
 * Where a layer's ranking starts from at an event: the least cost of a path up to the start of the engine's hindsight in each state,
 * and the best path before it, as they stood when the music passed the horizon.
 */
export type RankingStart = Readonly<{
  path: PathStart;
  settledBest: readonly Segment[];
  /** How the keys stood before the start, as they did when the music passed the horizon. */
  settledKeyPlaces?: SettledKeyPlaces;
}>;

/** How far back the ranking weighs the music: where it starts from, if anywhere but the first event, and the start of the hindsight now. */
export type Hindsight = Readonly<{
  start: RankingStart | undefined;
  horizon: number;
}>;

const WHOLE_PASSAGE: Hindsight = { start: undefined, horizon: 0 };

/**
 * The chord, key, or phrase hypotheses that become unlikely at the latest event, and how the likely ones rank.
 * The paths are weighed from the start of the engine's hindsight; a hypothesis that ended before it is no longer ranked, and keeps its likelihood.
 */
export function rankLayer(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  before: ReadonlyMap<string, Hypothesis>,
  kind: RankedKind,
  keyEvidence: KeyEvidence = noKeyEvidence,
  { start, horizon }: Hindsight = WHOLE_PASSAGE,
): Readonly<{
  unlikely: readonly Hypothesis[];
  ranking: Ranking;
  /** Whether the hypothesis is likely at the event: whether the best path through it there falls behind the best path by no more than the layer's margin. */
  isLikelyAt: (id: string, event: number) => boolean;
  /** How far the best path that takes the hypothesis in at the event falls behind the best path of all; infinitely far where it cannot. */
  shortfallAt: (id: string, event: number) => number;
  /** Where the ranking starts from at the next event. */
  startAfter: RankingStart | undefined;
}> {
  const first = start?.path.event ?? 0;
  const ranked = ofKinds(hypotheses, [kind]).filter(
    (each) => isRanked(each, kind) && isLive(each),
  );
  const live = ranked.filter((each) => !isBeyondHindsight(each, first));
  // A hypothesis that ended before the start is no longer ranked, whether or not the engine still lists it.
  const isSettled = (id: string) => {
    const each = hypotheses.get(id);
    return (
      each !== undefined &&
      isRanked(each, kind) &&
      isLive(each) &&
      isBeyondHindsight(each, first)
    );
  };
  const decorations = decorationsFinder(hypotheses);
  const context = {
    decorations,
    keyEvidence,
    resolutionCostAfter: resolutionCostsAmong(hypotheses),
  };
  const tables = pathTables(
    live.map((each) => stageOf(heard, each, context)),
    heard.eventIndex,
    (event) =>
      gapCostAt(heard, event, kind) +
      (kind === "Key" ? keyEvidence.keylessChordCostAt(event) : 0),
    start?.path,
  );
  const settledBest = start?.settledBest ?? [];
  const windowBest = bestPath(tables);
  const best = joinedPaths(settledBest, windowBest);
  // A hypothesis the best path takes in, before the start or after it, falls behind it by nothing. A phrase is taken whole,
  // so one that the best path took in before the start is measured, from the start on, by the best path through it.
  const onBest = new Set(
    (kind === "Phrase" ? windowBest : best).map((step) => step.id),
  );
  const windowShortfalls = shortfallsOf(tables);
  const settledKeys = start?.settledKeyPlaces ?? noSettledKeyPlaces;
  // A key is measured by the best path through it anywhere in its span, as it stood where the span lies before the start.
  const shortfalls = new Map(
    [...windowShortfalls].map(([id, shortfall]) => [
      id,
      onBest.has(id)
        ? 0
        : Math.min(shortfall, settledLeastShortfall(settledKeys, id)),
    ]),
  );
  const isWithin = (each: Hypothesis) => !isBeyondHindsight(each, horizon);
  // A phrase opens only once its cadence is heard, so it is weighed at once; any other hypothesis waits for the notes after it opens.
  const isUnlikely = (each: Hypothesis) =>
    isWithin(each) &&
    (shortfalls.get(each.id) ?? 0) > MARGINS[kind] + TOLERANCE &&
    !(each.kind === "Key" && keyEvidence.isAwaitingProof(each)) &&
    (kind === "Phrase" || (before.has(each.id) && !isYoung(heard, each)));
  const reason: Reason = {
    condition: unlikelyConditions[kind],
    isMet: false,
    isFinding: true,
    noteIds: [],
  };
  const settledSegments = segmentsById(settledBest);
  const indexOf = new Map(live.map((each, index) => [each.id, index]));
  const least = leastOf(tables);
  const keyPlaces =
    kind === "Key"
      ? joinedKeyPlaces(
          settledKeys,
          {
            runs: runsOf(live, tables, least),
            held: heldKeysByPlace(best, hypotheses, live),
          },
          first,
        )
      : undefined;
  // A hypothesis no longer ranked is taken as likely wherever it is asked about, as it was when the music passed the horizon,
  // and so is one where the best path before the start takes it in. A key stands before the start as it stood then.
  const shortfallAt = (id: string, event: number) => {
    const taken = settledSegments.get(id) ?? [];
    if (taken.some((each) => each.from <= event && event < each.to)) return 0;
    if (kind === "Key" && (event < first || isSettled(id)))
      return settledShortfallAt(settledKeys, id, event) ?? 0;
    if (isSettled(id)) return 0;
    const index = indexOf.get(id) ?? -1;
    const at = Math.max(event, first);
    return tables.forwardAt(at, index) + tables.backwardAt(at, index) - least;
  };
  const isLikelyAt = (id: string, event: number) =>
    shortfallAt(id, event) <= MARGINS[kind] + TOLERANCE;
  const alternatives = [
    // A key that ended before the start of the hindsight stays among the alternatives as it ranked when the music passed the horizon.
    ...live
      .filter(
        (each) =>
          (kind === "Key" || isWithin(each)) &&
          !isUnlikely(each) &&
          !onBest.has(each.id),
      )
      .map((each) => ({
        id: each.id,
        shortfall: shortfalls.get(each.id) ?? 0,
        detour: detourAfter(
          settledBest,
          windowBest,
          pathThrough(tables, each.id),
        ),
      })),
    ...settledKeys.alternatives.filter((each) => isSettled(each.id)),
  ].sort((one, other) => one.shortfall - other.shortfall);
  return {
    isLikelyAt,
    shortfallAt,
    unlikely: live
      .filter(isUnlikely)
      .map((each) => ({ ...each, status: "Unlikely", reasons: [reason] })),
    ranking: {
      best,
      alternatives,
      margin: MARGINS[kind],
      ...(keyPlaces !== undefined ? { shortfallsByPlace: keyPlaces.runs } : {}),
      ...(keyPlaces !== undefined && keyPlaces.held.size > 0
        ? { heldByPlace: keyPlaces.held }
        : {}),
    },
    startAfter:
      horizon <= first
        ? start
        : {
            path: pathStartAt(tables, horizon, start?.path, kind === "Key"),
            settledBest: clippedBefore(best, horizon),
            ...(keyPlaces !== undefined
              ? {
                  settledKeyPlaces: settledKeyPlacesBefore(
                    keyPlaces,
                    alternatives,
                    (id) => {
                      const each = hypotheses.get(id);
                      return (
                        each !== undefined && isBeyondHindsight(each, horizon)
                      );
                    },
                    horizon,
                  ),
                }
              : {}),
          },
  };
}

/**
 * Each hypothesis's shortfall at each event of its span within the tables, as runs of equal shortfall.
 * Only keys are given runs: a path may leave a key, or the bass, anywhere in its span, but takes a chord or a phrase whole, so their shortfall is the same throughout.
 */
function runsOf(
  live: readonly Hypothesis[],
  tables: PathTables,
  least: number,
): ReadonlyMap<string, readonly ShortfallRun[]> {
  return new Map(
    live.map((each, index) => [each.id, runsAt(tables, index, least)]),
  );
}

function runsAt(
  { first, spans, stages, forwardAt, backwardAt }: PathTables,
  index: number,
  least: number,
): readonly ShortfallRun[] {
  const runs: { from: number; to: number; shortfall: number }[] = [];
  const last = spans.lasts[index] ?? -1;
  for (
    let event = Math.max(stages[index]?.start ?? 0, first);
    event <= last;
    event++
  ) {
    const shortfall =
      forwardAt(event, index) + backwardAt(event, index) - least;
    const previous = runs.at(-1);
    if (
      previous !== undefined &&
      Math.abs(previous.shortfall - shortfall) <= TOLERANCE
    ) {
      previous.to = event + 1;
      previous.shortfall = Math.min(previous.shortfall, shortfall);
    } else runs.push({ from: event, to: event + 1, shortfall });
  }
  return runs;
}

/** The segments of the path, by the id of the hypothesis each takes in. */
function segmentsById(
  path: readonly Segment[],
): ReadonlyMap<string, readonly Segment[]> {
  const found = new Map<string, Segment[]>();
  for (const segment of path)
    found.set(segment.id, [...(found.get(segment.id) ?? []), segment]);
  return found;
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
  decorations: (chord: ChordHypothesis) => ReadonlySet<number>;
  keyEvidence: KeyEvidence;
  resolutionCostAfter: (
    chord: ChordHypothesis,
    entryCost: number,
  ) => (previousId: string) => number;
}>;

function stageOf(
  heard: Heard,
  hypothesis: Hypothesis,
  { decorations, keyEvidence, resolutionCostAfter }: StageContext,
): Stage {
  if (hypothesis.kind === "Chord") {
    const stage = chordStage(heard, hypothesis, decorations(hypothesis));
    return {
      ...stage,
      linkCostAfter: resolutionCostAfter(hypothesis, stage.entryCost),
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
 * Finds the notes confirmed as embellishing tones of a chord. A chord read with another ending decorates the same notes,
 * so the notes are those of every chord that begins where it does with the same chord. Some of them may have settled,
 * so they are found through the chords they rest on.
 */
function decorationsFinder(
  hypotheses: ReadonlyMap<string, Hypothesis>,
): (chord: ChordHypothesis) => ReadonlySet<number> {
  const known = new Map<string, ReadonlySet<number>>();
  return (chord) => {
    const key = familyKey(chord);
    const found =
      known.get(key) ??
      new Set(
        meeting(hypotheses, ["Chord"], chord.start, chord.start)
          .filter(
            (each) =>
              each.kind === "Chord" && familyKey(each) === familyKey(chord),
          )
          .flatMap((each) =>
            dependentsOf(hypotheses, each.id).flatMap((id) => {
              const tone = hypotheses.get(id);
              return tone?.kind === "Embellishment" && tone.status === "Ended"
                ? [tone.noteId]
                : [];
            }),
          ),
      );
    known.set(key, found);
    return found;
  };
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
  return ofKinds(hypotheses, ["Chord"]).flatMap((each) => {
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
