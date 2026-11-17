/**
 * The old key heard going on after a change of key away from it, as the rival of the change.
 * Whether a passage in another key is a modulation or only a tonicization depends on what follows (Kostka, Payne & Almén, pp. 256, 298, 315).
 * A modulation is confirmed by a cadence, and a key change that leads to no further cadence in the new key remains an extended tonicization
 * (Burstein & Straus, pp. 374, 386). So the old key stays offered after a confirming cadence until a phrase begun after it closes
 * with another authentic cadence in the new key, while the music has stayed there: a phrase reached after a return to the old key
 * shows a second visit, not that the first one stayed (Kostka, Payne & Almén, pp. 154, 256).
 * A return to the old key shows itself as a change of key does, by its accidentals (Burstein & Straus, p. 368; Kostka, p. 299):
 * a note in the old key's scale but outside the new key's.
 */
import { struckAt } from "#state/harmonicAnalysis/engine/chordJudge.ts";
import {
  type Hypothesis,
  isLive,
  type KeyHypothesis,
  type ModulationHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { ofKinds } from "#state/harmonicAnalysis/engine/revision.ts";
import type { Heard } from "#state/harmonicAnalysis/observations/heard.ts";
import {
  isInScale,
  type Key,
  keyId,
} from "#state/harmonicAnalysis/patterns/key.ts";

type Hypotheses = ReadonlyMap<string, Hypothesis>;

/** The changes of key away from the key at the point where it begins, from which it is heard going on. */
export function changesGoneOnFrom(
  hypotheses: Hypotheses,
  key: KeyHypothesis,
): readonly ModulationHypothesis[] {
  return ofKinds(hypotheses, ["Modulation"]).flatMap((each) =>
    each.kind === "Modulation" &&
    each.point === key.start &&
    keyId(each.from) === keyId(key.key)
      ? [each]
      : [],
  );
}

/** Whether a note in the key's scale but outside a key it is heard going on from a change to has been struck since the change. */
export function isReturnHeard(
  heard: Heard,
  hypotheses: Hypotheses,
  key: KeyHypothesis,
): boolean {
  const newKeys = changesGoneOnFrom(hypotheses, key).map((each) => each.to);
  if (newKeys.length === 0) return false;
  for (let event = key.start; event <= heard.eventIndex; event++)
    if (
      struckAt(heard, event).some(
        (note) =>
          isInScale(key.key, note.pitchClass) &&
          newKeys.some((other) => !isInScale(other, note.pitchClass)),
      )
    )
      return true;
  return false;
}

/**
 * Whether the key is heard going on from a live change of key that a phrase has confirmed,
 * while no phrase on the best path, begun at or after that phrase's goal, has closed with another authentic cadence in the new key.
 */
export function isAwaitingProof(
  heard: Heard,
  hypotheses: Hypotheses,
  bestPhraseIds: ReadonlySet<string>,
  key: KeyHypothesis,
): boolean {
  const confirmations = changesGoneOnFrom(hypotheses, key)
    .filter(isLive)
    .flatMap((change) => confirmationsOf(hypotheses, change));
  return (
    confirmations.length > 0 &&
    !confirmations.some((each) =>
      isClosedAgain(heard, hypotheses, bestPhraseIds, each, key),
    )
  );
}

type Confirmation = Readonly<{ since: number; key: string; to: Key }>;

/** Where each phrase that confirms the change's new key has its goal. */
function confirmationsOf(
  hypotheses: Hypotheses,
  change: ModulationHypothesis,
): readonly Confirmation[] {
  return ofKinds(hypotheses, ["Key"]).flatMap((other) => {
    if (other.kind !== "Key" || keyId(other.key) !== keyId(change.to))
      return [];
    const phrase = hypotheses.get(other.confirmedBy ?? "");
    return phrase?.kind === "Phrase"
      ? [{ since: phrase.goal, key: keyId(change.to), to: change.to }]
      : [];
  });
}

function isClosedAgain(
  heard: Heard,
  hypotheses: Hypotheses,
  bestPhraseIds: ReadonlySet<string>,
  { since, key, to }: Confirmation,
  old: KeyHypothesis,
): boolean {
  return [...bestPhraseIds].some((id) => {
    const phrase = hypotheses.get(id);
    return (
      phrase?.kind === "Phrase" &&
      phrase.start >= since &&
      !isReturnStruckBetween(heard, old, to, since, phrase.goal) &&
      phrase.cadenceIds.some((each) => isAuthenticIn(hypotheses.get(each), key))
    );
  });
}

function isAuthenticIn(cadence: Hypothesis | undefined, key: string): boolean {
  return (
    cadence?.kind === "Cadence" &&
    isLive(cadence) &&
    cadence.cadence === "Authentic" &&
    // A structural cadence: both chords in root position, not an inverted or leading-tone one (Kostka, Payne & Almén, p. 165).
    !NOT_STRUCTURAL.has(cadence.pattern.id) &&
    keyId(cadence.key) === key
  );
}

const NOT_STRUCTURAL = new Set([
  "inverted-imperfect-authentic-cadence",
  "leading-tone-imperfect-authentic-cadence",
]);

/** Whether a note in the old key's scale but outside the new key's is struck from one event up to another. */
function isReturnStruckBetween(
  heard: Heard,
  old: KeyHypothesis,
  newKey: Key,
  from: number,
  to: number,
): boolean {
  for (let event = from; event <= Math.min(to, heard.eventIndex); event++)
    if (
      struckAt(heard, event).some(
        (note) =>
          isInScale(old.key, note.pitchClass) &&
          !isInScale(newKey, note.pitchClass),
      )
    )
      return true;
  return false;
}
