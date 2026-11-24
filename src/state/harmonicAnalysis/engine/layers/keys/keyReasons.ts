/**
 * Why a key is offered, in the terms of the key model: how the best labelling of the segments stands over the key's run, as weighed at the latest event.
 * Only the segments weighed again at this step are looked at, so the work per event stays bounded.
 */
import type { Reason } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  KEY_COUNT,
  keyScoresOf,
} from "#state/harmonicAnalysis/engine/layers/keys/keyProfiles.ts";
import type { KeyRun } from "#state/harmonicAnalysis/engine/layers/keys/keyRuns.ts";
import {
  CHANGE_PENALTY,
  type KeySearch,
  preferredKeyAt,
} from "#state/harmonicAnalysis/engine/layers/keys/keySearch.ts";
import { heardSegmentOf } from "#state/harmonicAnalysis/engine/layers/keys/keySegments.ts";
import type { Heard } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { type Key, keyName } from "#state/harmonicAnalysis/patterns/key.ts";

/** A score higher than another by no more than this is equal to it, since sums of fractions may differ in their last digits. */
const TOLERANCE = 1e-9;

/** Finds the reason for each run's key hypothesis, the keys spelled as the passage's signature suggests. */
export function keyReasonFinder(
  heard: Heard,
  search: KeySearch,
  spell: (index: number) => Key,
): (run: KeyRun) => Reason {
  return (run) => {
    const key = keyName(spell(run.key));
    const name = (index: number) => keyName(spell(index));
    if (!run.isTaken)
      return findingOf(
        `The notes heard here fit ${key} almost as well as ${name(preferredKeyAt(search, run.leastWeighed ?? run.last))}.`,
      );
    const rival = outscoringKey(heard, search, run);
    if (rival !== undefined)
      return findingOf(
        `The notes here fit ${name(rival)} slightly better, but not by enough to change key, so ${key} goes on.`,
      );
    return findingOf(
      run.enteredFrom === "Start"
        ? `The notes heard here fit ${key} best.`
        : `From here the notes fit ${key} so much better that the music changes key.`,
    );
  };
}

/**
 * How far another key's notes must lead the run's key, summed over neighbouring segments, before the screen says the key goes on in spite of them.
 * A constant for showing, with no source: half the cost of a change of key, so that a single chord of another key, such as a subdominant, does not count.
 */
const NOTABLE_LEAD = CHANGE_PENALTY / 2;

/**
 * Another key whose notes lead the run's key by a notable amount over neighbouring segments weighed at this step, where the best labelling stays in the run's key,
 * if there is one: the first to reach that lead.
 */
function outscoringKey(
  heard: Heard,
  search: KeySearch,
  run: KeyRun,
): number | undefined {
  const leads = new Float64Array(KEY_COUNT);
  for (
    let segment = Math.max(run.first, search.tracedFrom);
    segment <= run.last;
    segment++
  ) {
    if (preferredKeyAt(search, segment) !== run.key) {
      leads.fill(0);
      continue;
    }
    const scores = keyScoresOf(heardSegmentOf(heard, segment));
    const own = scores[run.key] ?? 0;
    for (let key = 0; key < KEY_COUNT; key++) {
      const lead = (scores[key] ?? 0) - own;
      leads[key] = lead > TOLERANCE ? (leads[key] ?? 0) + lead : 0;
      if ((leads[key] ?? 0) >= NOTABLE_LEAD) return key;
    }
  }
  return undefined;
}

function findingOf(sentence: string): Reason {
  return { condition: sentence, isMet: true, isFinding: true, noteIds: [] };
}
