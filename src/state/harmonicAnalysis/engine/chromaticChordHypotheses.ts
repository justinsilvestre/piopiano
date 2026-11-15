/**
 * Picardy thirds and common-tone diminished seventh chords. A Picardy third opens on a major tonic triad in a minor key;
 * whether it ends a phrase, which its definition asks, cannot be told yet. A common-tone diminished seventh chord opens
 * once the triad it embellishes returns after it, the triad's root sounding as it begins.
 */

import type {
  ChordHypothesis,
  EmbellishingChordHypothesis,
  Hypothesis,
  KeyHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  type Heard,
  soundingAt,
} from "#state/harmonicAnalysis/observations/heard.ts";
import { pitchClassOf } from "#state/harmonicAnalysis/observations/pitch.ts";
import {
  chordId,
  pitchClassesOf,
  wordsFor,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import {
  commonToneDiminishedSeventh,
  picardyThird,
} from "#state/harmonicAnalysis/patterns/chromaticChord.ts";
import { keyName } from "#state/harmonicAnalysis/patterns/key.ts";

export const chromaticChordConditions = {
  picardyChord: "The tonic triad of a minor key sounds as a major triad.",
  picardyPlace:
    "It is the final tonic of a phrase, which the analysis cannot tell yet.",
  commonTone:
    "A diminished seventh chord comes between two statements of a major triad whose root it shares, the root sounding as it begins.",
} as const;

export function derivedChromaticChords(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
): readonly EmbellishingChordHypothesis[] {
  const all = [...hypotheses.values()];
  const chords = all.flatMap((each) =>
    each.kind === "Chord" && isLive(each) ? [each] : [],
  );
  const keys = all.flatMap((each) =>
    each.kind === "Key" && isLive(each) && each.key.mode === "Minor"
      ? [each]
      : [],
  );
  const found = new Map<string, EmbellishingChordHypothesis>();
  for (const chord of chords) {
    for (const key of keys)
      if (isPicardy(chord, key)) {
        const hypothesis = picardyOf(chord, key);
        found.set(hypothesis.id, hypothesis);
      }
    const commonTone = commonToneOf(heard, chord, chords);
    if (commonTone !== undefined) found.set(commonTone.id, commonTone);
  }
  const lost = all.flatMap((each) =>
    each.kind === "EmbellishingChord" &&
    (each.pattern === picardyThird ||
      each.pattern === commonToneDiminishedSeventh) &&
    !found.has(each.id) &&
    isLive(each)
      ? [{ ...each, status: "Closed" as const }]
      : [],
  );
  return [...found.values(), ...lost];
}

function isPicardy(chord: ChordHypothesis, key: KeyHypothesis): boolean {
  return (
    chord.chord.quality === "Major" &&
    pitchClassOf(chord.chord.root) === pitchClassOf(key.key.tonic) &&
    chord.start >= key.start &&
    (key.end === undefined || chord.start < key.end)
  );
}

function picardyOf(
  chord: ChordHypothesis,
  key: KeyHypothesis,
): EmbellishingChordHypothesis {
  return {
    kind: "EmbellishingChord",
    id: `picardy:${chord.id}:${key.id}`,
    layer: "Function",
    label: "Picardy third",
    claim: `In ${keyName(key.key)}, the tonic sounds as a major triad, its third raised.`,
    pattern: picardyThird,
    start: chord.start,
    end: chord.end,
    status: chord.status,
    support: 1 / 2,
    restsOn: [chord.id, key.id],
    reasons: [
      {
        condition: chromaticChordConditions.picardyChord,
        isMet: true,
        noteIds: [],
        via: chord.id,
      },
      {
        condition: chromaticChordConditions.picardyPlace,
        isMet: false,
        noteIds: [],
      },
    ],
    role: "Picardy",
    key: key.key,
  };
}

function commonToneOf(
  heard: Heard,
  middle: ChordHypothesis,
  chords: readonly ChordHypothesis[],
): EmbellishingChordHypothesis | undefined {
  const end = middle.end;
  if (middle.chord.quality !== "DiminishedSeventh" || end === undefined)
    return undefined;
  const members = pitchClassesOf(middle.chord);
  const sounding = soundingAt(heard, middle.start).map(
    (note) => note.pitchClass,
  );
  const triads = chords.filter(
    (each) =>
      each.chord.quality === "Major" &&
      members.includes(pitchClassOf(each.chord.root)) &&
      sounding.includes(pitchClassOf(each.chord.root)),
  );
  const before = triads.find(
    (each) =>
      each.start < middle.start &&
      (each.end === undefined || each.end >= middle.start),
  );
  const after =
    before === undefined
      ? undefined
      : triads.find(
          (each) =>
            chordId(each.chord) === chordId(before.chord) &&
            (each.start === end ||
              (each.id === before.id && (each.end ?? end + 1) > end)),
        );
  if (before === undefined || after === undefined) return undefined;
  return {
    kind: "EmbellishingChord",
    id: `common-tone:${middle.id}`,
    layer: "Function",
    label: "CT°⁷",
    claim: `The diminished seventh chord embellishes the ${wordsFor(before.chord)}, sustaining its root while the other notes move by step and back.`,
    pattern: commonToneDiminishedSeventh,
    start: middle.start,
    end: middle.end,
    status: middle.status,
    support: 1,
    restsOn: [before.id, middle.id, after.id],
    reasons: [
      {
        condition: chromaticChordConditions.commonTone,
        isMet: true,
        noteIds: [],
        via: middle.id,
      },
    ],
    role: "Neighbor",
    key: undefined,
  };
}
