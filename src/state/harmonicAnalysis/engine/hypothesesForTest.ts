/** Hypotheses written out for tests of the engine's bookkeeping, where only their ids, spans, statuses, and what they rest on matter. */

import type {
  BassHypothesis,
  Behind,
  ChordHypothesis,
  EmbellishingChordHypothesis,
  Hypothesis,
  KeyHypothesis,
  NumeralHypothesis,
  ProgressionHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { entryOf } from "#state/harmonicAnalysis/patterns/chord.ts";
import { chord } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import { cadentialSixFour } from "#state/harmonicAnalysis/patterns/embellishingChord.ts";
import { tonicFunction } from "#state/harmonicAnalysis/patterns/harmonicFunction.ts";
import { majorKey } from "#state/harmonicAnalysis/patterns/key.ts";
import { entryOfShape } from "#state/harmonicAnalysis/patterns/progression.ts";
import { bass } from "#state/harmonicAnalysis/patterns/voice.ts";

/** A hypothesis of C major with the given id and span, resting on the given ids. */
export function keyForTest(
  id: string,
  [start, end]: readonly [number, number | undefined],
  restsOn: readonly string[] = [],
): KeyHypothesis {
  return {
    kind: "Key",
    id,
    layer: "Key",
    label: "C",
    claim: "In C major.",
    pattern: majorKey,
    start,
    end,
    status: end === undefined ? "Open" : "Ended",
    fit: 1,
    restsOn,
    reasons: [],
    key: { tonic: { letter: "C", alter: 0 }, mode: "Major" },
    confirmedBy: undefined,
  };
}

/** A hypothesis that a chord is I in C major, with the given id and span, resting on the given ids. */
export function numeralForTest(
  id: string,
  [start, end]: readonly [number, number | undefined],
  restsOn: readonly string[] = [],
): NumeralHypothesis {
  return {
    kind: "Numeral",
    id,
    layer: "Function",
    label: "I",
    claim: "The chord is I in C major.",
    pattern: tonicFunction,
    start,
    end,
    status: end === undefined ? "Open" : "Ended",
    fit: 1,
    restsOn,
    reasons: [],
    numeral: { kind: "Diatonic", degree: 1, text: "I" },
    key: { tonic: { letter: "C", alter: 0 }, mode: "Major" },
    chordId: restsOn[0] ?? "",
    bassMember: 0,
    harmonicFunction: "Tonic",
  };
}

/** A tonic–dominant–tonic progression in C major with the given id and span, resting on the given numerals in order. */
export function progressionForTest(
  id: string,
  [start, end]: readonly [number, number | undefined],
  restsOn: readonly string[],
): ProgressionHypothesis {
  return {
    kind: "Progression",
    id,
    layer: "Phrase",
    label: "T–D–T in C major",
    claim: "In C major, the chords move tonic, then dominant, then tonic.",
    pattern: entryOfShape("TonicDominantTonic"),
    start,
    end,
    status: end === undefined ? "Open" : "Ended",
    fit: 1,
    restsOn,
    reasons: [],
    shape: "TonicDominantTonic",
    key: { tonic: { letter: "C", alter: 0 }, mode: "Major" },
  };
}

/** A C-major chord in root position with the given id and span, resting on the given ids. */
export function chordForTest(
  id: string,
  [start, end]: readonly [number, number | undefined],
  restsOn: readonly string[] = [],
): ChordHypothesis {
  return {
    kind: "Chord",
    id,
    layer: "Harmony",
    label: "C",
    claim: "A C-major triad.",
    pattern: entryOf("Major"),
    start,
    end,
    status: end === undefined ? "Open" : "Ended",
    fit: 1,
    restsOn,
    reasons: [],
    chord: chord("C"),
    basses: [
      { from: start, noteId: undefined, member: 0, realNoteId: undefined },
    ],
    memberIds: [],
    pending: [],
    doubts: [],
  };
}

/** Why a chord is offered behind others, where each rule given offers it behind the leader given, and the first ranks it there. */
export function behindForTest(
  leaderId: string,
  ...rules: readonly string[]
): Behind {
  return {
    leaderId,
    rule: rules[0] ?? "",
    reasons: rules.map((rule) => ({
      leaderId,
      rule,
      offeredOn: { condition: rule, isMet: true, noteIds: [] },
    })),
  };
}

/** A hypothesis that the note with id 0 is the bass, with the given id and span. */
export function bassForTest(
  id: string,
  [start, end]: readonly [number, number | undefined],
): BassHypothesis {
  return {
    kind: "Bass",
    id,
    layer: "Voice",
    label: "C3",
    claim: "C3 is the bass.",
    pattern: bass,
    start,
    end,
    status: end === undefined ? "Open" : "Ended",
    fit: 1,
    restsOn: [],
    reasons: [],
    noteId: 0,
  };
}

/** A cadential six-four in C major with the given id and span, resting on its tonic six-four and then the dominants that resolve it. */
export function cadentialSixFourForTest(
  id: string,
  [start, end]: readonly [number, number | undefined],
  restsOn: readonly string[],
): EmbellishingChordHypothesis {
  return {
    kind: "EmbellishingChord",
    id,
    layer: "Function",
    label: "Cad⁶₄",
    claim: "In C major, the six-four embellishes the V that follows it.",
    pattern: cadentialSixFour,
    start,
    end,
    status: end === undefined ? "Open" : "Ended",
    fit: 1,
    restsOn,
    reasons: [],
    role: "Cadential",
    key: { tonic: { letter: "C", alter: 0 }, mode: "Major" },
  };
}

/**
 * A cadential six-four, "cadential", over the chord "six-four-chord" from event 0 to 2, resolved by two rival dominants from event 2 to 4:
 * the numerals "dominant" over "dominant-chord" and "dominant-seventh" over "dominant-seventh-chord", all in the key "key".
 */
export function cadentialSixFourPassageForTest(): readonly Hypothesis[] {
  return [
    keyForTest("key", [0, undefined]),
    chordForTest("six-four-chord", [0, 2]),
    chordForTest("dominant-chord", [2, 4]),
    chordForTest("dominant-seventh-chord", [2, 4]),
    numeralForTest("six-four", [0, 2], ["six-four-chord", "key"]),
    numeralForTest("dominant", [2, 4], ["dominant-chord", "key"]),
    numeralForTest(
      "dominant-seventh",
      [2, 4],
      ["dominant-seventh-chord", "key"],
    ),
    cadentialSixFourForTest(
      "cadential",
      [0, 4],
      ["six-four", "dominant", "dominant-seventh"],
    ),
  ];
}

/**
 * A cadential six-four, "cadential", from event 0 and not yet resolved, over two readings of its six-four that differ only in where they end:
 * the numerals "six-four" over "six-four-chord" and "six-four-other" over "six-four-other-chord", in the key "key".
 */
export function sixFourReadingsPassageForTest(): readonly Hypothesis[] {
  return [
    keyForTest("key", [0, undefined]),
    chordForTest("six-four-chord", [0, undefined]),
    chordForTest("six-four-other-chord", [0, undefined]),
    numeralForTest("six-four", [0, undefined], ["six-four-chord", "key"]),
    numeralForTest(
      "six-four-other",
      [0, undefined],
      ["six-four-other-chord", "key"],
    ),
    cadentialSixFourForTest(
      "cadential",
      [0, undefined],
      ["six-four", "six-four-other"],
    ),
  ];
}
