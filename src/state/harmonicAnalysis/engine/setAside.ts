/**
 * Setting aside hypotheses about chords, keys, and phrases that rival hypotheses account for much better, so that the layers built on them,
 * such as Roman numerals, cadences, and periods, are built only from hypotheses still worth following.
 * A hypothesis set aside stays set aside: the best path through it falls behind the best of all as the music goes on, and rarely catches up.
 * A hypothesis is kept at the event it opens at, and while its span began less than a beat ago, so that its next notes have a say.
 */

import type { Ranking } from "#state/harmonicAnalysis/analysis.ts";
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
  pathTables,
  type Stage,
  shortfallsOf,
} from "#state/harmonicAnalysis/engine/pathShortfall.ts";
import {
  bestPath,
  pathThrough,
} from "#state/harmonicAnalysis/engine/pathTrace.ts";
import type { Heard } from "#state/harmonicAnalysis/observations/heard.ts";
import { beatLengthOf } from "#state/harmonicAnalysis/observations/metricWeight.ts";
import { phrase } from "#state/harmonicAnalysis/patterns/cadence.ts";
import { chordId } from "#state/harmonicAnalysis/patterns/chord.ts";

/** How far behind the best path the best path through a hypothesis may fall before it is set aside, in the units of `hypothesisCosts.ts`. */
const MARGINS = { Chord: 2, Key: 6, Phrase: 2 } as const;

export const setAsideConditions = {
  Chord:
    "Another way of dividing the music into chords leaves fewer notes outside its chords and changes chord on stronger beats.",
  Key: "Another key, or another place to change key, suits the notes heard so far much better.",
  Phrase:
    "Another way of dividing the music into phrases gives phrases nearer four or eight measures long, with cadences on stronger beats.",
} as const;

export type RankedKind = keyof typeof MARGINS;

/** Whether the hypothesis was set aside because rival hypotheses account for the music much better, rather than with what it rests on. */
export function isOutranked(hypothesis: Hypothesis): boolean {
  const conditions: readonly string[] = Object.values(setAsideConditions);
  return (
    hypothesis.status === "SetAside" &&
    hypothesis.reasons.some((each) => conditions.includes(each.condition))
  );
}

/** The chord, key, or phrase hypotheses set aside at the latest event, and how those kept rank. */
export function setAside(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  before: ReadonlyMap<string, Hypothesis>,
  kind: RankedKind,
): Readonly<{ setAside: readonly Hypothesis[]; ranking: Ranking }> {
  const live = [...hypotheses.values()].filter(
    (each) => isRanked(each, kind) && isLive(each),
  );
  const decorations = decorationsByChord(hypotheses);
  const tables = pathTables(
    live.map((each) => stageOf(heard, each, decorations)),
    heard.eventIndex,
    (event) => gapCostAt(heard, event, kind),
  );
  const shortfalls = shortfallsOf(tables);
  const isSetAside = (each: Hypothesis) =>
    (shortfalls.get(each.id) ?? 0) > MARGINS[kind] &&
    before.has(each.id) &&
    !isYoung(heard, each);
  const reason: Reason = {
    condition: setAsideConditions[kind],
    isMet: false,
    noteIds: [],
  };
  const best = bestPath(tables);
  return {
    setAside: live
      .filter(isSetAside)
      .map((each) => ({ ...each, status: "SetAside", reasons: [reason] })),
    ranking: {
      best,
      alternatives: live
        .filter(
          (each) =>
            !isSetAside(each) && !best.some((step) => step.id === each.id),
        )
        .map((each) => ({
          id: each.id,
          shortfall: shortfalls.get(each.id) ?? 0,
          path: pathThrough(tables, each.id),
        }))
        .sort((first, second) => first.shortfall - second.shortfall),
    },
  };
}

/** Phrases are ranked as single phrases only: pairs, periods, and their parts are built from the phrases kept. */
function isRanked(hypothesis: Hypothesis, kind: RankedKind): boolean {
  return (
    hypothesis.kind === kind &&
    (kind !== "Phrase" || hypothesis.pattern === phrase)
  );
}

function stageOf(
  heard: Heard,
  hypothesis: Hypothesis,
  decorations: ReadonlyMap<string, ReadonlySet<number>>,
): Stage {
  if (hypothesis.kind === "Chord")
    return chordStage(
      heard,
      hypothesis,
      decorations.get(familyKey(hypothesis)) ?? new Set(),
    );
  if (hypothesis.kind === "Key") return keyStage(heard, hypothesis);
  if (hypothesis.kind === "Phrase") return phraseStage(heard, hypothesis);
  throw new Error(`No ranking for ${hypothesis.kind}.`);
}

function gapCostAt(heard: Heard, event: number, kind: RankedKind): number {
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
