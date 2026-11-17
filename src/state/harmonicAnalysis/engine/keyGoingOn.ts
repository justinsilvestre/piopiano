/**
 * The old key heard going on after a change of key away from it, as the rival of the change.
 * Whether a passage in another key is a modulation or only a tonicization depends on what follows (Kostka, Payne & Almén, pp. 256, 298, 315).
 * A modulation is confirmed by a cadence, and a key change that leads to no further cadence in the new key remains an extended tonicization
 * (Burstein & Straus, pp. 374, 386). So the old key stays offered after a confirming cadence until a phrase begun after it closes
 * with another authentic cadence in the new key.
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
import { isInScale, keyId } from "#state/harmonicAnalysis/patterns/key.ts";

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
      isClosedAgain(hypotheses, bestPhraseIds, each),
    )
  );
}

type Confirmation = Readonly<{ since: number; key: string }>;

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
      ? [{ since: phrase.goal, key: keyId(change.to) }]
      : [];
  });
}

function isClosedAgain(
  hypotheses: Hypotheses,
  bestPhraseIds: ReadonlySet<string>,
  { since, key }: Confirmation,
): boolean {
  return [...bestPhraseIds].some((id) => {
    const phrase = hypotheses.get(id);
    return (
      phrase?.kind === "Phrase" &&
      phrase.start >= since &&
      phrase.cadenceIds.some((each) => isAuthenticIn(hypotheses.get(each), key))
    );
  });
}

function isAuthenticIn(cadence: Hypothesis | undefined, key: string): boolean {
  return (
    cadence?.kind === "Cadence" &&
    isLive(cadence) &&
    cadence.cadence === "Authentic" &&
    keyId(cadence.key) === key
  );
}
