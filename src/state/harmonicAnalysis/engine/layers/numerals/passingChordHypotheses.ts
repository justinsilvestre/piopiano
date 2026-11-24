/**
 * Passing and neighbor chords: any chord whose bass passes by step between the basses of the chords around it, or leaves one and returns.
 * One opens once the chord after it begins, and closes when the chords it rests on no longer allow it.
 */

import {
  endingAtFinder,
  startingAtFinder,
} from "#state/harmonicAnalysis/engine/collections/placeLookup.ts";
import type {
  ChordHypothesis,
  EmbellishingChordHypothesis,
  Hypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  bassNoteOf,
  firstMemberInBass,
  memberInBassAt,
} from "#state/harmonicAnalysis/engine/layers/chords/bassUnder.ts";
import type { Heard } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import {
  anchorsNear,
  changedRanges,
  rebuiltFrom,
} from "#state/harmonicAnalysis/engine/rebuilding.ts";
import {
  type Changes,
  meeting,
  near,
  ofKinds,
} from "#state/harmonicAnalysis/engine/revision.ts";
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
  const ranges = changedRanges(
    changes,
    hypotheses,
    (each) => each.kind === "Chord",
    heard.eventIndex,
  );
  // The chords around a chord near a change may have settled, so they are looked up by place.
  const chords = near(hypotheses, ["Chord"], ranges.merged, 1).flatMap(
    (each) => (each.kind === "Chord" && isLive(each) ? [each] : []),
  );
  const startingAt = startingAtFinder(hypotheses, "Chord");
  const endingAt = endingAtFinder(hypotheses, "Chord");
  // The chord before is heard over its bass as the middle chord begins, and the others over their bass where they begin.
  const bassMidiOf = (chord: ChordHypothesis | undefined, event?: number) =>
    chord === undefined ? undefined : bassNoteOf(heard, chord, event)?.midi;
  const isNear = anchorsNear(chords, changes, ranges);
  const found = new Map<string, EmbellishingChordHypothesis>();
  for (const middle of chords) {
    if (middle.end === undefined || middle.start === 0) continue;
    if (!isNear.has(middle.id)) continue;
    const differs = (other: ChordHypothesis) =>
      chordId(other.chord) !== chordId(middle.chord);
    const before = meeting(hypotheses, ["Chord"], middle.start, middle.start)
      .flatMap((each) => (each.kind === "Chord" && isLive(each) ? [each] : []))
      .find((each) => differs(each) && each.start < middle.start);
    const after = startingAt(middle.end).find(differs);
    const [beforeBass, bass, afterBass] = [
      bassMidiOf(before, middle.start - 1),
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
      firstMemberInBass(middle) === 2 &&
      endingAt(middle.start).some(
        (each) => differs(each) && memberInBassAt(each, middle.start - 1) === 0,
      ) &&
      startingAt(middle.end).some(
        (each) => differs(each) && firstMemberInBass(each) === 0,
      );
    const role = isPedal ? "Pedal" : roleOfBass(beforeBass, bass, afterBass);
    if (role === undefined) continue;
    const hypothesis = opened(middle, role, [before.id, middle.id, after.id]);
    found.set(hypothesis.id, hypothesis);
  }
  return rebuiltFrom(
    found,
    ofKinds(hypotheses, ["EmbellishingChord"]).flatMap((each) =>
      each.kind === "EmbellishingChord" &&
      [passingChord, neighborChord, passingSixFour, pedalSixFour].includes(
        each.pattern,
      )
        ? [each]
        : [],
    ),
    (each) => each.restsOn[1],
    isNear,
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
          : firstMemberInBass(middle) === 2
            ? passingSixFour
            : passingChord,
    start: middle.start,
    end: middle.end,
    status: middle.status,
    fit: 1,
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
