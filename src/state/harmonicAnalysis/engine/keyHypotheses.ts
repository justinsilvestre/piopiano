/**
 * Keys. The keys of the written signature open at the start, and a key opens wherever a chord that could be its tonic or dominant begins,
 * once every member of a triad has been heard, unless a likely hypothesis of the key is already open,
 * if the key is closely related to a key being heard, as most keys that music moves to are (Kostka, Payne & Almén, p. 300),
 * or a note heard in the chord lies outside the scales of the keys being heard, since such notes are what tell a listener of a move to any other key (p. 299).
 * A key opening after the start may become a change of key, once a cadence confirms it. A key can open again from a later chord once notes outside its scale have been heard,
 * so that where a change of key begins stays open to revision. Notes of its scale keep its fit, and notes outside it lower it without closing it.
 * A key the best path of keys has left can open again from a later chord, so that the music can be heard returning to it:
 * a passage is read in the home key where the music goes on and cadences there (Kostka, Payne & Almén, p. 256),
 * a listener does not lose the tonic so quickly (p. 288), and every key of a piece is heard against the main key it comes back to
 * (Burstein & Straus, p. 271).
 * For the same reason, a hypothesis of a key that has fallen beyond the margin of keys where the music now is says nothing for its key there,
 * even where the best path never took it in, so that a key heard early in a piece can be heard again on the music's return to it.
 */

import type { Ranking } from "#state/harmonicAnalysis/analysis.ts";
import { struckAt } from "#state/harmonicAnalysis/engine/chordJudge.ts";
import type {
  ChordHypothesis,
  Hypothesis,
  KeyHypothesis,
  Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { covers } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isReturnHeard } from "#state/harmonicAnalysis/engine/keyGoingOn.ts";
import { ofKinds } from "#state/harmonicAnalysis/engine/revision.ts";
import type { Heard } from "#state/harmonicAnalysis/observations/heard.ts";
import { nameOf } from "#state/harmonicAnalysis/observations/pitch.ts";
import { pitchClassesStruckBetween } from "#state/harmonicAnalysis/observations/pitchClassesHeard.ts";
import {
  allKeys,
  closelyRelated,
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
import { isBeyondMarginAt } from "#state/harmonicAnalysis/shortfallByPlace.ts";

export function openedKeys(
  heard: Heard,
  chords: readonly ChordHypothesis[],
  hypotheses: ReadonlyMap<string, Hypothesis>,
  keeps: (open: KeyHypothesis) => boolean = keepsKeyOpen(
    heard,
    hypotheses,
    () => false,
  ),
): readonly KeyHypothesis[] {
  const openKeys = ofKinds(hypotheses, ["Key"]).flatMap((each) =>
    each.kind === "Key" &&
    each.end === undefined &&
    (each.status === "Open" || each.status === "Unlikely")
      ? [each]
      : [],
  );
  const isHeld = (key: Key, start: number) =>
    openKeys.some(
      (each) =>
        keyId(each.key) === keyId(key) &&
        each.start <= start &&
        (each.start === start || keeps(each)),
    );
  const found = new Map<string, KeyHypothesis>();
  const signature = heard.events[0]?.keySignature;
  if (heard.eventIndex === 0 && signature !== undefined)
    for (const key of allKeys().filter((each) => hasSignature(each, signature)))
      found.set(keyId(key), opened(heard, key, 0, signatureReason));
  const around = [
    ...keysHeard(heard, hypotheses),
    ...[...found.values()].map((each) => each.key),
  ];
  const near = new Set(
    around.flatMap((key) => [key, ...closelyRelated(key)].map(keyId)),
  );
  for (const chord of chords) {
    // A triad not yet heard in full suggests no key of its own: a member it lacks is taken from the keys being heard.
    if (isIncompleteTriad(chord)) continue;
    const isForeign = !around.some((key) => isHeardWithin(heard, chord, key));
    for (const key of allKeys()) {
      if (isHeld(key, chord.start) || found.has(keyId(key))) continue;
      if (!isTonicOrDominant(chord.chord, key)) continue;
      if (!near.has(keyId(key)) && !isForeign) continue;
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
  }
  return [...found.values()];
}

/**
 * Whether an open hypothesis of a key keeps the same key from opening again from a later chord.
 * A key already heard from no later says all that the same key from here would, where it was likely before these notes,
 * or where every note since is in its scale and it only waits to be weighed again; but not once the best path of keys has left it,
 * nor where it is heard going on from a change of key and a note since has shown a return to it (see `keyGoingOn.ts`).
 */
export function keepsKeyOpen(
  heard: Heard,
  before: ReadonlyMap<string, Hypothesis>,
  isLeft: (id: string) => boolean,
): (open: KeyHypothesis) => boolean {
  return (open) =>
    !isLeft(open.id) &&
    !isReturnHeard(heard, before, open) &&
    (before.get(open.id)?.status === "Open" ||
      fitOf(heard, open.key, open.start) === 1);
}

/**
 * Whether a key hypothesis no longer speaks for its key after the event, as the ranking of keys stood then:
 * the best path of keys took it in and has moved on to another, or it falls beyond the margin of keys at the event.
 */
export function isLeftBy(
  ranking: Ranking | undefined,
  id: string,
  event: number,
): boolean {
  if (ranking === undefined) return false;
  const isPassed =
    ranking.best.some((each) => each.id === id) &&
    ranking.best.at(-1)?.id !== id;
  return isPassed || isBeyondMarginAt(ranking, id, event);
}

/** Whether every note of the chord heard so far belongs to the key's scale. */
function isHeardWithin(
  heard: Heard,
  chord: ChordHypothesis,
  key: Key,
): boolean {
  return chord.memberIds.every((id) => {
    const note = heard.observations.notes[id];
    return note === undefined || isInScale(key, note.pitchClass);
  });
}

/** Whether the chord is a major or minor triad with a member not yet heard. */
export function isIncompleteTriad(chord: ChordHypothesis): boolean {
  return ["Major", "Minor"].includes(chord.chord.quality) && chord.fit < 1;
}

/**
 * The key heard on from the given event, as the rival of a change of key there: the same key, with the notes outside it only decorating it.
 * Passing to it from the key before is no change of key (see `keyStage`).
 */
export function continuedKey(
  heard: Heard,
  key: KeyHypothesis,
  start: number,
): KeyHypothesis {
  return {
    ...opened(heard, key.key, start, {
      condition: keyConditions.stays,
      isMet: true,
      noteIds: [],
    }),
    claim: `The music stays in ${keyName(key.key)}: the notes outside it only decorate it.`,
  };
}

/**
 * The keys the analysis takes part of the music at the latest event to be in: those of the live key hypotheses that include it,
 * or the keys of the written signature before any has opened.
 */
export function keysHeard(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
): readonly Key[] {
  const live = ofKinds(hypotheses, ["Key"]).flatMap((each) =>
    each.kind === "Key" && covers(each, heard.eventIndex) ? [each.key] : [],
  );
  if (live.length > 0) return live;
  const signature = heard.events[0]?.keySignature;
  return signature === undefined
    ? []
    : allKeys().filter((each) => hasSignature(each, signature));
}

/** The key's fit after the latest event: the share of the pitch classes heard in its span that belong to its scale. */
export function updatedKey(
  heard: Heard,
  hypothesis: KeyHypothesis,
): KeyHypothesis {
  const fit = fitOf(heard, hypothesis.key, hypothesis.start, hypothesis.end);
  if (fit === hypothesis.fit) return hypothesis;
  const isMet = fit > hypothesis.fit;
  const telling = struckAt(heard, heard.eventIndex).filter(
    (note) => isInScale(hypothesis.key, note.pitchClass) === isMet,
  );
  const names = [...new Set(telling.map((note) => nameOf(note.spelling)))];
  const listed = names
    .map((name, index) => `${index === 0 ? "The" : "the"} ${name}`)
    .join(" and ");
  const verb = isMet
    ? names.length === 1
      ? "belongs to"
      : "belong to"
    : names.length === 1
      ? "lies outside"
      : "lie outside";
  return {
    ...hypothesis,
    fit,
    reasons: [
      names.length === 0
        ? { condition: keyConditions.scale, isMet, noteIds: [] }
        : {
            condition: `${listed} ${verb} its scale.`,
            isMet,
            isFinding: true,
            noteIds: telling.map((note) => note.id),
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
    fit: fitOf(heard, key, start),
    restsOn: reason.via === undefined ? [] : [reason.via],
    reasons: [reason],
    key,
    confirmedBy: undefined,
  };
}

/** The key's fit over a span: the share of the pitch classes heard from the start, up to the end if it has one, that belong to its scale. */
export function fitOf(
  heard: Heard,
  key: Key,
  start: number,
  end?: number,
): number {
  return keyFit(
    key,
    pitchClassesStruckBetween(heard, start, end).map((pitchClass) => ({
      pitchClass,
    })),
  );
}
