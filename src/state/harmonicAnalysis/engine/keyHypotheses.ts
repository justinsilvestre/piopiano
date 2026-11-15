/**
 * Keys. The keys of the written signature open at the start, and a key opens wherever a chord that could be its tonic or dominant begins.
 * A key opening after the start may become a change of key, once a cadence confirms it. A key can open again from a later chord once notes outside its scale have been heard,
 * so that where a change of key begins stays open to revision. Notes of its scale keep its support, and notes outside it lower it without closing it.
 */

import { struckAt } from "#state/harmonicAnalysis/engine/chordJudge.ts";
import type {
  ChordHypothesis,
  Hypothesis,
  KeyHypothesis,
  Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { ofKinds } from "#state/harmonicAnalysis/engine/revision.ts";
import type { Heard } from "#state/harmonicAnalysis/observations/heard.ts";
import {
  allKeys,
  hasSignature,
  isInScale,
  type Key,
  keyConditions,
  keyFit,
  keyId,
  keyName,
  majorKey,
  minorKey,
} from "#state/harmonicAnalysis/patterns/key.ts";
import { isTonicOrDominant } from "#state/harmonicAnalysis/patterns/numeral.ts";

export function openedKeys(
  heard: Heard,
  chords: readonly ChordHypothesis[],
  hypotheses: ReadonlyMap<string, Hypothesis>,
): readonly KeyHypothesis[] {
  // A key already open from no later and with every note since in its scale says all that the same key from here would.
  const openKeys = ofKinds(hypotheses, ["Key"]).flatMap((each) =>
    each.kind === "Key" && each.status === "Open" ? [each] : [],
  );
  const isHeld = (key: Key, start: number) =>
    openKeys.some(
      (each) =>
        keyId(each.key) === keyId(key) &&
        each.start <= start &&
        (each.support === 1 || each.start === start),
    );
  const found = new Map<string, KeyHypothesis>();
  const signature = heard.events[0]?.keySignature;
  if (heard.eventIndex === 0 && signature !== undefined)
    for (const key of allKeys().filter((each) => hasSignature(each, signature)))
      found.set(keyId(key), opened(heard, key, 0, signatureReason));
  for (const chord of chords)
    for (const key of allKeys()) {
      if (isHeld(key, chord.start) || found.has(keyId(key))) continue;
      if (!isTonicOrDominant(chord.chord, key)) continue;
      found.set(
        keyId(key),
        opened(heard, key, chord.start, {
          condition: keyConditions.center,
          isMet: true,
          noteIds: [],
          via: chord.id,
        }),
      );
    }
  return [...found.values()];
}

/** The key's support after the latest event: the share of the notes in its span that belong to its scale. */
export function updatedKey(
  heard: Heard,
  hypothesis: KeyHypothesis,
): KeyHypothesis {
  const support = fitOf(heard, hypothesis.key, hypothesis.start);
  if (support === hypothesis.support) return hypothesis;
  const struck = struckAt(heard, heard.eventIndex);
  const isMet = support > hypothesis.support;
  return {
    ...hypothesis,
    support,
    reasons: [
      {
        condition: keyConditions.scale,
        isMet,
        noteIds: struck
          .filter(
            (note) => isInScale(hypothesis.key, note.pitchClass) === isMet,
          )
          .map((note) => note.id),
      },
    ],
  };
}

const signatureReason: Reason = {
  condition: keyConditions.signature,
  isMet: true,
  noteIds: [],
};

function opened(
  heard: Heard,
  key: Key,
  start: number,
  reason: Reason,
): KeyHypothesis {
  const isOpening = start === 0;
  return {
    kind: "Key",
    id: `key:${start}:${keyId(key)}`,
    layer: "Key",
    label: keyName(key),
    claim: isOpening
      ? `The music is in ${keyName(key)}.`
      : `The music is in ${keyName(key)} from here.`,
    pattern: key.mode === "Major" ? majorKey : minorKey,
    start,
    end: undefined,
    status: "Open",
    support: fitOf(heard, key, start),
    restsOn: reason.via === undefined ? [] : [reason.via],
    reasons: [reason],
    key,
    confirmedBy: undefined,
  };
}

function fitOf(heard: Heard, key: Key, start: number): number {
  return keyFit(
    key,
    heard.notes.filter((note) => note.eventIndex >= start),
  );
}
