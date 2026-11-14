/**
 * The analysis engine. At each event it extends every kept interpretation with each way of hearing the event,
 * scores the results over the whole passage so far, and keeps the best of them, making sure that distinct readings survive.
 */
import type { Context } from "#state/harmonicAnalysis/engine/context.ts";
import {
  extensionsOf,
  type SegmentCache,
} from "#state/harmonicAnalysis/engine/extension.ts";
import {
  empty,
  type Interpretation,
} from "#state/harmonicAnalysis/engine/interpretation.ts";
import { scoreOf } from "#state/harmonicAnalysis/engine/scoring.ts";
import { isValidAtLatestEvent } from "#state/harmonicAnalysis/engine/validity.ts";
import {
  type Heard,
  heardUpTo,
} from "#state/harmonicAnalysis/observations/heard.ts";
import type { Observations } from "#state/harmonicAnalysis/observations/observations.ts";
import { chordId } from "#state/harmonicAnalysis/patterns/chord.ts";
import { keyId } from "#state/harmonicAnalysis/patterns/key.ts";

/** A kept interpretation, with its score and its context at the event it was kept. */
export type Scored = Readonly<{
  interpretation: Interpretation;
  score: number;
  context: Context | undefined;
}>;

/** What the engine holds after an event: the interpretations it keeps, best first. */
export type State = Readonly<{ heard: Heard; kept: readonly Scored[] }>;

/** How many interpretations are kept by score alone. */
const BEAM = 50;
/** How many more are kept so that each distinct account of the keys keeps its best interpretation. */
const KEPT_FOR_KEYS = 25;
/** How many more are kept so that each distinct latest harmony and set of cadences keeps its best interpretation. */
const KEPT_FOR_HARMONY = 15;

/** The engine's state after each event of the passage, in order. */
export function analyse(observations: Observations): readonly State[] {
  const states: State[] = [];
  let kept: readonly Scored[] = [
    { interpretation: empty, score: 0, context: undefined },
  ];
  for (
    let eventIndex = 0;
    eventIndex < observations.events.length;
    eventIndex++
  ) {
    const heard = heardUpTo(observations, eventIndex);
    kept = nextKept(heard, kept);
    states.push({ heard, kept });
  }
  return states;
}

function nextKept(heard: Heard, kept: readonly Scored[]): readonly Scored[] {
  const candidates: Scored[] = [];
  const cache: SegmentCache = new Map();
  for (const { interpretation, context: parent } of kept)
    for (const context of extensionsOf(heard, parent, interpretation, cache))
      if (isValidAtLatestEvent(context))
        candidates.push({
          interpretation: context.interpretation,
          score: scoreOf(context),
          context,
        });
  return selected(candidates);
}

/**
 * The best candidates, then the best of each distinct account of the keys that would otherwise be lost,
 * then the best of each distinct latest harmony and set of cadences.
 */
function selected(candidates: readonly Scored[]): readonly Scored[] {
  const ranked = [...candidates].sort((a, b) => b.score - a.score);
  const kept = ranked.slice(0, BEAM);
  for (const [varietyOf, room] of [
    [keyRegionsOf, KEPT_FOR_KEYS],
    [latestHarmonyOf, KEPT_FOR_HARMONY],
  ] as const) {
    const seen = new Set(kept.map(varietyOf));
    const limit = kept.length + room;
    for (const candidate of ranked) {
      if (kept.length >= limit) break;
      const variety = varietyOf(candidate);
      if (seen.has(variety)) continue;
      seen.add(variety);
      kept.push(candidate);
    }
  }
  return kept;
}

/** Where each key begins. */
function keyRegionsOf({ interpretation }: Scored): string {
  return interpretation.segments
    .filter((segment, index) => {
      const before = interpretation.segments[index - 1];
      return before === undefined || keyId(segment.key) !== keyId(before.key);
    })
    .map((segment) => `${segment.start}:${keyId(segment.key)}`)
    .join(",");
}

/** The latest harmony, and where phrases close. */
function latestHarmonyOf({ interpretation }: Scored): string {
  const latest = interpretation.segments.at(-1);
  const harmony =
    latest === undefined ? "" : `${latest.start}:${chordId(latest.chord)}`;
  return `${harmony}|${interpretation.cadences.map((cadence) => `${cadence.goalStart}${cadence.kind}`).join(",")}`;
}
