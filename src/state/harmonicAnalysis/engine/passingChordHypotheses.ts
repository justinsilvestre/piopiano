/**
 * Passing and neighbor chords: any chord whose bass passes by step between the basses of the chords around it, or leaves one and returns.
 * One opens once the chord after it begins, and closes when the chords it rests on no longer allow it.
 */

import { bassNoteOf } from "#state/harmonicAnalysis/engine/bassHypotheses.ts";
import type {
  ChordHypothesis,
  EmbellishingChordHypothesis,
  Hypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  anchorsNear,
  changedRanges,
  rebuiltFrom,
} from "#state/harmonicAnalysis/engine/rebuilding.ts";
import {
  type Changes,
  ofKinds,
} from "#state/harmonicAnalysis/engine/revision.ts";
import type { Heard } from "#state/harmonicAnalysis/observations/heard.ts";
import { chordId, wordsFor } from "#state/harmonicAnalysis/patterns/chord.ts";
import {
  embellishingChordConditions,
  neighborChord,
  passingChord,
  passingSixFour,
  pedalSixFour,
  roleOfBass,
} from "#state/harmonicAnalysis/patterns/embellishingChord.ts";

export function derivedPassingChords(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  changes: Changes,
): readonly EmbellishingChordHypothesis[] {
  const all = ofKinds(hypotheses, ["Chord", "EmbellishingChord"]);
  const chords = all.flatMap((each) =>
    each.kind === "Chord" && isLive(each) ? [each] : [],
  );
  const startingAt = new Map<number, ChordHypothesis[]>();
  for (const chord of chords)
    startingAt.set(chord.start, [
      ...(startingAt.get(chord.start) ?? []),
      chord,
    ]);
  const bassMidiOf = (chord: ChordHypothesis | undefined) =>
    chord === undefined
      ? undefined
      : bassNoteOf(heard, hypotheses, chord)?.midi;
  const near = anchorsNear(
    chords,
    changes,
    changedRanges(
      changes,
      hypotheses,
      (each) => each.kind === "Chord",
      heard.eventIndex,
    ),
  );
  const found = new Map<string, EmbellishingChordHypothesis>();
  for (const middle of chords) {
    if (middle.end === undefined || middle.start === 0) continue;
    if (!near.has(middle.id)) continue;
    const differs = (other: ChordHypothesis) =>
      chordId(other.chord) !== chordId(middle.chord);
    const before = chords.find(
      (each) =>
        differs(each) &&
        each.start < middle.start &&
        (each.end === undefined || each.end >= middle.start),
    );
    const after = (startingAt.get(middle.end) ?? []).find(differs);
    const [beforeBass, bass, afterBass] = [
      bassMidiOf(before),
      bassMidiOf(middle),
      bassMidiOf(after),
    ];
    if (
      before === undefined ||
      after === undefined ||
      beforeBass === undefined ||
      bass === undefined ||
      afterBass === undefined
    )
      continue;
    const isPedal =
      beforeBass === bass &&
      afterBass === bass &&
      middle.bassMember === 2 &&
      chords.some(
        (each) =>
          differs(each) && each.end === middle.start && each.bassMember === 0,
      ) &&
      (startingAt.get(middle.end) ?? []).some(
        (each) => differs(each) && each.bassMember === 0,
      );
    const role = isPedal ? "Pedal" : roleOfBass(beforeBass, bass, afterBass);
    if (role === undefined) continue;
    const hypothesis = opened(middle, role, [before.id, middle.id, after.id]);
    found.set(hypothesis.id, hypothesis);
  }
  return rebuiltFrom(
    found,
    all.flatMap((each) =>
      each.kind === "EmbellishingChord" &&
      [passingChord, neighborChord, passingSixFour, pedalSixFour].includes(
        each.pattern,
      )
        ? [each]
        : [],
    ),
    (each) => each.restsOn[1],
    near,
  );
}

const WORDS = {
  Passing: {
    label: "passing",
    claim: "passes between the chords around it, its bass a passing tone",
    condition: embellishingChordConditions.passingBass,
  },
  Neighbor: {
    label: "neighbor",
    claim: "decorates the chord around it, its bass a neighbor tone",
    condition: embellishingChordConditions.neighborBass,
  },
  Pedal: {
    label: "pedal",
    claim:
      "sounds over the held bass of the chord around it, its upper notes embellishing that chord",
    condition: embellishingChordConditions.pedalBass,
  },
} as const;

function opened(
  middle: ChordHypothesis,
  role: "Passing" | "Neighbor" | "Pedal",
  restsOn: readonly string[],
): EmbellishingChordHypothesis {
  const words = WORDS[role];
  return {
    kind: "EmbellishingChord",
    id: `embellishing:${middle.id}:${role}`,
    layer: "Function",
    label: `${middle.label} ${words.label}`,
    claim: `The ${wordsFor(middle.chord)} ${words.claim}.`,
    pattern:
      role === "Pedal"
        ? pedalSixFour
        : role === "Neighbor"
          ? neighborChord
          : middle.bassMember === 2
            ? passingSixFour
            : passingChord,
    start: middle.start,
    end: middle.end,
    status: middle.status,
    support: 1,
    restsOn,
    reasons: [
      {
        condition: embellishingChordConditions.between,
        isMet: true,
        noteIds: [],
        via: middle.id,
      },
      { condition: words.condition, isMet: true, noteIds: [] },
    ],
    role,
    key: undefined,
  };
}
